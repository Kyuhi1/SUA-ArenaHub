import uuid
from contextlib import asynccontextmanager

from fastapi import APIRouter, Depends, FastAPI, HTTPException, Query
from sqlalchemy import select, text
from sqlalchemy.exc import SQLAlchemyError
from sqlalchemy.orm import Session

from .auth import require_jwt
from .db import Base, engine, get_db
from .logic import active_season, apply_decay, default_rating, find_rating, process_match_completed
from .monitoring import log, log_requests, start_monitoring
from .models import EntityType, Rating, RatingHistory, Season, SeasonStatus, normalize_game, utcnow
from .seed import seed
from .schemas import (
    DecayResult,
    ErrorOut,
    EventAck,
    LeaderboardEntry,
    MatchCompletedEvent,
    RatingHistoryOut,
    RatingOut,
    SeasonCreate,
    SeasonOut,
)


@asynccontextmanager
async def lifespan(app: FastAPI):
    Base.metadata.create_all(bind=engine)
    seed()
    start_monitoring()
    yield


app = FastAPI(title="ArenaHub Rating Service", version="1.0.0", lifespan=lifespan)
app.middleware("http")(log_requests)
service_router = APIRouter(prefix="/v1")
router = APIRouter(prefix="/v1", dependencies=[Depends(require_jwt)])

UNAUTHORIZED = {401: {"model": ErrorOut}}


@app.get("/health", tags=["health"], responses={503: {"model": ErrorOut}})
def health(db: Session = Depends(get_db)):
    try:
        db.execute(text("SELECT 1"))
    except SQLAlchemyError:
        raise HTTPException(status_code=503, detail="Database is not reachable")
    return {"status": "ok"}


@router.post(
    "/events/match-completed",
    response_model=EventAck,
    status_code=202,
    tags=["events"],
    responses={**UNAUTHORIZED, 400: {"model": ErrorOut}},
)
def match_completed(event: MatchCompletedEvent, db: Session = Depends(get_db)):
    if event.team_a_id == event.team_b_id:
        raise HTTPException(status_code=400, detail="Teams must be different")
    if event.winner_team_id not in (None, event.team_a_id, event.team_b_id):
        raise HTTPException(status_code=400, detail="Winner must be one of the teams")
    processed = process_match_completed(db, event)
    if processed:
        rating_a = find_rating(db, EntityType.TEAM, event.team_a_id, event.game, None)
        rating_b = find_rating(db, EntityType.TEAM, event.team_b_id, event.game, None)
        log("INFO", f"MatchCompleted {event.match_id} processed: team {event.team_a_id} rating {rating_a.rating}, team {event.team_b_id} rating {rating_b.rating}")
    else:
        log("INFO", f"MatchCompleted {event.match_id} ignored, already processed")
    return EventAck(match_id=event.match_id, status="processed" if processed else "ignored")



def rating_or_default(db: Session, entity_type: EntityType, entity_id: uuid.UUID, game: str, season_id: int | None):
    game = normalize_game(game)
    return find_rating(db, entity_type, entity_id, game, season_id) or default_rating(entity_type, entity_id, game, season_id)


@service_router.get("/ratings", response_model=list[RatingOut], tags=["ratings"], responses={400: {"model": ErrorOut}})
def team_ratings(
    game: str,
    team_ids: str = Query(alias="teamIds", description="Comma separated team UUIDs"),
    season_id: int | None = None,
    db: Session = Depends(get_db),
):
    try:
        ids = [uuid.UUID(value.strip()) for value in team_ids.split(",") if value.strip()]
    except ValueError:
        raise HTTPException(status_code=400, detail="teamIds must be a comma separated list of UUIDs")
    return [rating_or_default(db, EntityType.TEAM, team_id, game, season_id) for team_id in ids]


@router.get("/ratings/teams/{team_id}", response_model=RatingOut, tags=["ratings"], responses=UNAUTHORIZED)
def team_rating(team_id: uuid.UUID, game: str, season_id: int | None = None, db: Session = Depends(get_db)):
    return rating_or_default(db, EntityType.TEAM, team_id, game, season_id)


@router.get("/ratings/players/{player_id}", response_model=RatingOut, tags=["ratings"], responses=UNAUTHORIZED)
def player_rating(player_id: uuid.UUID, game: str, season_id: int | None = None, db: Session = Depends(get_db)):
    return rating_or_default(db, EntityType.PLAYER, player_id, game, season_id)


@router.get("/ratings/{entity_type}/{entity_id}/history", response_model=list[RatingHistoryOut], tags=["ratings"], responses=UNAUTHORIZED)
def rating_history(
    entity_type: EntityType,
    entity_id: uuid.UUID,
    game: str | None = None,
    season_id: int | None = None,
    db: Session = Depends(get_db),
):
    query = select(RatingHistory).where(
        RatingHistory.entity_type == entity_type.value,
        RatingHistory.entity_id == entity_id,
        RatingHistory.season_id.is_(None) if season_id is None else RatingHistory.season_id == season_id,
    )
    if game is not None:
        query = query.where(RatingHistory.game == normalize_game(game))
    return db.scalars(query.order_by(RatingHistory.created_at, RatingHistory.id)).all()



@router.get("/leaderboards", response_model=list[LeaderboardEntry], tags=["leaderboards"], responses=UNAUTHORIZED)
def leaderboard(
    game: str,
    entity_type: EntityType = EntityType.TEAM,
    season_id: int | None = None,
    limit: int = Query(50, ge=1, le=500),
    db: Session = Depends(get_db),
):
    query = (
        select(Rating)
        .where(
            Rating.game == normalize_game(game),
            Rating.entity_type == entity_type.value,
            Rating.season_id.is_(None) if season_id is None else Rating.season_id == season_id,
        )
        .order_by(Rating.rating.desc(), Rating.wins.desc(), Rating.entity_id)
        .limit(limit)
    )
    return [
        LeaderboardEntry(rank=rank, **RatingOut.model_validate(rating).model_dump())
        for rank, rating in enumerate(db.scalars(query).all(), start=1)
    ]



@router.post("/seasons", response_model=SeasonOut, status_code=201, tags=["seasons"], responses={**UNAUTHORIZED, 409: {"model": ErrorOut}})
def create_season(body: SeasonCreate, db: Session = Depends(get_db)):
    if active_season(db, body.game) is not None:
        raise HTTPException(status_code=409, detail="This game already has an active season")
    season = Season(name=body.name, game=body.game, status=SeasonStatus.ACTIVE.value, started_at=utcnow())
    db.add(season)
    db.commit()
    log("INFO", f"Season {season.id} ({season.name}, {season.game}) created")
    return season


@router.get("/seasons", response_model=list[SeasonOut], tags=["seasons"], responses=UNAUTHORIZED)
def list_seasons(game: str | None = None, status: SeasonStatus | None = None, db: Session = Depends(get_db)):
    query = select(Season).order_by(Season.id)
    if game is not None:
        query = query.where(Season.game == normalize_game(game))
    if status is not None:
        query = query.where(Season.status == status.value)
    return db.scalars(query).all()


@router.post(
    "/seasons/{season_id}/close",
    response_model=SeasonOut,
    tags=["seasons"],
    responses={**UNAUTHORIZED, 404: {"model": ErrorOut}, 409: {"model": ErrorOut}},
)
def close_season(season_id: int, db: Session = Depends(get_db)):
    season = db.get(Season, season_id)
    if season is None:
        raise HTTPException(status_code=404, detail="Season not found")
    if season.status == SeasonStatus.CLOSED.value:
        raise HTTPException(status_code=409, detail="Season is already closed")
    season.status = SeasonStatus.CLOSED.value
    season.ended_at = utcnow()
    db.commit()
    log("INFO", f"Season {season.id} ({season.name}, {season.game}) closed")
    return season



@router.post("/ratings/decay", response_model=DecayResult, tags=["ratings"], responses=UNAUTHORIZED)
def decay(
    days: int = Query(30, ge=1),
    amount: int = Query(25, ge=1),
    game: str | None = None,
    db: Session = Depends(get_db),
):
    ratings = apply_decay(db, days, amount, game)
    log("INFO", f"Decay applied: {len(ratings)} ratings lowered by up to {amount} after {days} days of inactivity")
    return DecayResult(days=days, amount=amount, affected=len(ratings), ratings=ratings)


app.include_router(service_router)
app.include_router(router)
