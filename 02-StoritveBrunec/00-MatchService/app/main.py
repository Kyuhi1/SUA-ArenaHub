from contextlib import asynccontextmanager

from fastapi import APIRouter, Depends, FastAPI, HTTPException
from sqlalchemy import select
from sqlalchemy.orm import Session

from .db import Base, engine, get_db
from .logic import complete_match, get_match, open_dispute, require_no_draw, require_status, require_team
from .models import Match, MatchStatus
from .schemas import ErrorOut, MatchCreate, MatchOut, ResultReport, ScheduleConfirm, ScheduleProposal


@asynccontextmanager
async def lifespan(app: FastAPI):
    Base.metadata.create_all(bind=engine)
    yield


app = FastAPI(title="ArenaHub Match Service", version="1.0.0", lifespan=lifespan)
router = APIRouter(prefix="/v1")

NOT_FOUND = {404: {"model": ErrorOut}}
CONFLICT = {400: {"model": ErrorOut}, 404: {"model": ErrorOut}, 409: {"model": ErrorOut}}


@app.get("/health", tags=["health"])
def health():
    return {"status": "ok"}


@router.post("/matches", response_model=MatchOut, status_code=201, tags=["matches"], responses={400: {"model": ErrorOut}})
def create_match(body: MatchCreate, db: Session = Depends(get_db)):
    if body.team_a_id == body.team_b_id:
        raise HTTPException(status_code=400, detail="A team cannot play against itself")
    match = Match(**body.model_dump(), status=MatchStatus.SCHEDULED.value)
    db.add(match)
    db.commit()
    return match


@router.get("/matches", response_model=list[MatchOut], tags=["matches"])
def list_matches(
    tournament_id: int | None = None,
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
        query = query.where(Match.game == game)
    return db.scalars(query).all()


@router.get("/matches/{match_id}", response_model=MatchOut, tags=["matches"], responses=NOT_FOUND)
def read_match(match_id: int, db: Session = Depends(get_db)):
    return get_match(db, match_id)



@router.post("/matches/{match_id}/schedule/propose", response_model=MatchOut, tags=["schedule"], responses=CONFLICT)
def propose_schedule(match_id: int, body: ScheduleProposal, db: Session = Depends(get_db)):
    match = get_match(db, match_id)
    require_status(match, MatchStatus.SCHEDULED)
    require_team(match, body.team_id)
    match.proposed_at = body.proposed_at
    match.proposed_by_team_id = body.team_id
    db.commit()
    return match


@router.post("/matches/{match_id}/schedule/confirm", response_model=MatchOut, tags=["schedule"], responses=CONFLICT)
def confirm_schedule(match_id: int, body: ScheduleConfirm, db: Session = Depends(get_db)):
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
    return match


@router.post("/matches/{match_id}/start", response_model=MatchOut, tags=["matches"], responses=CONFLICT)
def start_match(match_id: int, db: Session = Depends(get_db)):
    match = get_match(db, match_id)
    require_status(match, MatchStatus.READY)
    match.status = MatchStatus.IN_PROGRESS.value
    db.commit()
    return match



@router.post("/matches/{match_id}/results", response_model=MatchOut, tags=["results"], responses=CONFLICT)
def report_result(match_id: int, body: ResultReport, db: Session = Depends(get_db)):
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
    return match


app.include_router(router)
