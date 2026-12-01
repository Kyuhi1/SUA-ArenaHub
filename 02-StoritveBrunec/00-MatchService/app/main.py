from contextlib import asynccontextmanager

from fastapi import APIRouter, Depends, FastAPI, HTTPException
from sqlalchemy import select
from sqlalchemy.orm import Session

from .db import Base, engine, get_db
from .logic import get_match
from .models import Match, MatchStatus
from .schemas import ErrorOut, MatchCreate, MatchOut


@asynccontextmanager
async def lifespan(app: FastAPI):
    Base.metadata.create_all(bind=engine)
    yield


app = FastAPI(title="ArenaHub Match Service", version="1.0.0", lifespan=lifespan)
router = APIRouter(prefix="/v1")

NOT_FOUND = {404: {"model": ErrorOut}}
CONFLICT = {404: {"model": ErrorOut}, 409: {"model": ErrorOut}}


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


app.include_router(router)
