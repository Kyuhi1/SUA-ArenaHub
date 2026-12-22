import uuid
from contextlib import asynccontextmanager

from fastapi import APIRouter, Depends, FastAPI, HTTPException, Request
from sqlalchemy import select, text
from sqlalchemy.exc import SQLAlchemyError
from sqlalchemy.orm import Session

from .auth import require_jwt
from .db import Base, engine, get_db
from .events import publish_match_completed
from .monitoring import log, log_requests, start_monitoring
from .seed import seed
from .logic import (
    complete_match,
    get_match,
    open_dispute,
    require_no_draw,
    require_status,
    require_team,
    reset_for_rematch,
)
from .models import Dispute, DisputeStatus, Match, MatchStatus, normalize_game
from .schemas import (
    DisputeCreate,
    DisputeOut,
    DisputeResolve,
    ErrorOut,
    ForfeitRequest,
    MatchCreate,
    MatchOut,
    ResultReport,
    ScheduleConfirm,
    ScheduleProposal,
)


@asynccontextmanager
async def lifespan(app: FastAPI):
    Base.metadata.create_all(bind=engine)
    seed()
    start_monitoring()
    yield


app = FastAPI(title="ArenaHub Match Service", version="1.0.0", lifespan=lifespan)
app.middleware("http")(log_requests)
service_router = APIRouter(prefix="/v1")
router = APIRouter(prefix="/v1", dependencies=[Depends(require_jwt)])

UNAUTHORIZED = {401: {"model": ErrorOut}}
NOT_FOUND = {**UNAUTHORIZED, 404: {"model": ErrorOut}}
CONFLICT = {**NOT_FOUND, 400: {"model": ErrorOut}, 409: {"model": ErrorOut}}


@app.get("/health", tags=["health"], responses={503: {"model": ErrorOut}})
def health(db: Session = Depends(get_db)):
    try:
        db.execute(text("SELECT 1"))
    except SQLAlchemyError:
        raise HTTPException(status_code=503, detail="Database is not reachable")
    return {"status": "ok"}


@service_router.post("/matches", response_model=MatchOut, status_code=201, tags=["matches"], responses={400: {"model": ErrorOut}})
def create_match(body: MatchCreate, db: Session = Depends(get_db)):
    if body.team_a_id == body.team_b_id:
        raise HTTPException(status_code=400, detail="A team cannot play against itself")
    data = body.model_dump()
    # ID-ji igralcev se hranijo v JSON stolpcu kot nizi
    for key in ("team_a_player_ids", "team_b_player_ids"):
        if data[key] is not None:
            data[key] = [str(player_id) for player_id in data[key]]
    match = Match(**data, status=MatchStatus.SCHEDULED.value)
    db.add(match)
    db.commit()
    log("INFO", f"Match {match.id} created ({match.game}, round {match.round}), status SCHEDULED")
    return match


@router.get("/matches", response_model=list[MatchOut], tags=["matches"], responses=UNAUTHORIZED)
def list_matches(
    tournament_id: uuid.UUID | None = None,
    status: MatchStatus | None = None,
    game: str | None = None,
    db: Session = Depends(get_db),
):
    query = select(Match).order_by(Match.id)
    if tournament_id is not None:
        query = query.where(Match.tournament_id == tournament_id)
    if status is not None:
        query = query.where(Match.status == status.value)
    if game is not None:
        query = query.where(Match.game == normalize_game(game))
    return db.scalars(query).all()


@router.get("/matches/{match_id}", response_model=MatchOut, tags=["matches"], responses=NOT_FOUND)
def read_match(match_id: uuid.UUID, db: Session = Depends(get_db)):
    return get_match(db, match_id)



@router.post("/matches/{match_id}/schedule/propose", response_model=MatchOut, tags=["schedule"], responses=CONFLICT)
def propose_schedule(match_id: uuid.UUID, body: ScheduleProposal, db: Session = Depends(get_db)):
    match = get_match(db, match_id)
    require_status(match, MatchStatus.SCHEDULED)
    require_team(match, body.team_id)
    match.proposed_at = body.proposed_at
    match.proposed_by_team_id = body.team_id
    db.commit()
    log("INFO", f"Match {match.id}: team {body.team_id} proposed {body.proposed_at.isoformat()}")
    return match


@router.post("/matches/{match_id}/schedule/confirm", response_model=MatchOut, tags=["schedule"], responses=CONFLICT)
def confirm_schedule(match_id: uuid.UUID, body: ScheduleConfirm, db: Session = Depends(get_db)):
    match = get_match(db, match_id)
    require_status(match, MatchStatus.SCHEDULED)
    require_team(match, body.team_id)
    if match.proposed_at is None:
        raise HTTPException(status_code=409, detail="No schedule has been proposed")
    if match.proposed_by_team_id == body.team_id:
        raise HTTPException(status_code=409, detail="The other team must confirm the proposal")
    match.scheduled_at = match.proposed_at
    match.proposed_at = None
    match.proposed_by_team_id = None
    match.status = MatchStatus.READY.value
    db.commit()
    log("INFO", f"Match {match.id} status READY, scheduled at {match.scheduled_at.isoformat()}")
    return match


@router.post("/matches/{match_id}/start", response_model=MatchOut, tags=["matches"], responses=CONFLICT)
def start_match(match_id: uuid.UUID, db: Session = Depends(get_db)):
    match = get_match(db, match_id)
    require_status(match, MatchStatus.READY)
    match.status = MatchStatus.IN_PROGRESS.value
    db.commit()
    log("INFO", f"Match {match.id} status IN_PROGRESS")
    return match



@router.post("/matches/{match_id}/results", response_model=MatchOut, tags=["results"], responses=CONFLICT)
def report_result(match_id: uuid.UUID, body: ResultReport, request: Request, db: Session = Depends(get_db)):
    match = get_match(db, match_id)
    require_status(match, MatchStatus.IN_PROGRESS, MatchStatus.AWAITING_CONFIRMATION)
    require_team(match, body.team_id)
    require_no_draw(body.score_a, body.score_b)
    if body.team_id == match.team_a_id:
        if match.report_a_score_a is not None:
            raise HTTPException(status_code=409, detail="Team has already reported a result")
        match.report_a_score_a, match.report_a_score_b = body.score_a, body.score_b
    else:
        if match.report_b_score_a is not None:
            raise HTTPException(status_code=409, detail="Team has already reported a result")
        match.report_b_score_a, match.report_b_score_b = body.score_a, body.score_b
    if match.report_a is None or match.report_b is None:
        match.status = MatchStatus.AWAITING_CONFIRMATION.value
    elif match.report_a == match.report_b:
        complete_match(match, body.score_a, body.score_b)
    else:
        open_dispute(db, match, body.team_id, "Reported results do not match")
    db.commit()
    log("INFO", f"Match {match.id}: team {body.team_id} reported {body.score_a}:{body.score_b}, status {match.status}")
    if match.status == MatchStatus.DISPUTED.value:
        log("WARN", f"Match {match.id} DISPUTED: reported results do not match")
    if match.status == MatchStatus.COMPLETED.value:
        publish_match_completed(match, request.headers.get("Authorization"))
    return match



@router.post("/matches/{match_id}/disputes", response_model=DisputeOut, status_code=201, tags=["disputes"], responses=CONFLICT)
def create_dispute(match_id: uuid.UUID, body: DisputeCreate, db: Session = Depends(get_db)):
    match = get_match(db, match_id)
    require_status(match, MatchStatus.IN_PROGRESS, MatchStatus.AWAITING_CONFIRMATION)
    require_team(match, body.team_id)
    dispute = open_dispute(db, match, body.team_id, body.reason, body.evidence_url)
    db.commit()
    log("WARN", f"Match {match.id} DISPUTED: dispute {dispute.id} opened by team {body.team_id}")
    return dispute


@router.get("/matches/{match_id}/disputes", response_model=list[DisputeOut], tags=["disputes"], responses=NOT_FOUND)
def list_disputes(match_id: uuid.UUID, db: Session = Depends(get_db)):
    get_match(db, match_id)
    return db.scalars(select(Dispute).where(Dispute.match_id == match_id).order_by(Dispute.id)).all()


@router.post(
    "/matches/{match_id}/disputes/{dispute_id}/resolve",
    response_model=MatchOut,
    tags=["disputes"],
    responses=CONFLICT,
)
def resolve_dispute(match_id: uuid.UUID, dispute_id: int, body: DisputeResolve, request: Request, db: Session = Depends(get_db)):
    match = get_match(db, match_id)
    dispute = db.get(Dispute, dispute_id)
    if dispute is None or dispute.match_id != match_id:
        raise HTTPException(status_code=404, detail="Dispute not found")
    if dispute.status != DisputeStatus.OPEN.value:
        raise HTTPException(status_code=409, detail="Dispute is already resolved")
    require_status(match, MatchStatus.DISPUTED)
    if body.rematch:
        reset_for_rematch(match)
        dispute.resolution = body.resolution or "Rematch ordered"
    else:
        if body.score_a is None or body.score_b is None:
            raise HTTPException(status_code=400, detail="Provide score_a and score_b or set rematch=true")
        require_no_draw(body.score_a, body.score_b)
        complete_match(match, body.score_a, body.score_b)
        dispute.resolution = body.resolution or f"Final score set to {body.score_a}:{body.score_b}"
    dispute.status = DisputeStatus.RESOLVED.value
    db.commit()
    log("INFO", f"Dispute {dispute.id} resolved ({dispute.resolution}), match {match.id} status {match.status}")
    if match.status == MatchStatus.COMPLETED.value:
        publish_match_completed(match, request.headers.get("Authorization"))
    return match



@router.post("/matches/{match_id}/forfeit", response_model=MatchOut, tags=["results"], responses=CONFLICT)
def forfeit_match(match_id: uuid.UUID, body: ForfeitRequest, request: Request, db: Session = Depends(get_db)):
    match = get_match(db, match_id)
    require_status(match, MatchStatus.SCHEDULED, MatchStatus.READY, MatchStatus.IN_PROGRESS)
    require_team(match, body.team_id)
    if body.team_id == match.team_a_id:
        complete_match(match, 0, 1)
    else:
        complete_match(match, 1, 0)
    db.commit()
    log("WARN", f"Match {match.id} forfeited by team {body.team_id}")
    if match.status == MatchStatus.COMPLETED.value:
        publish_match_completed(match, request.headers.get("Authorization"))
    return match


app.include_router(service_router)
app.include_router(router)
