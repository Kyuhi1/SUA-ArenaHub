from contextlib import asynccontextmanager

from fastapi import APIRouter, Depends, FastAPI, HTTPException
from sqlalchemy.orm import Session

from .db import Base, engine, get_db
from .logic import process_match_completed
from .schemas import ErrorOut, EventAck, MatchCompletedEvent


@asynccontextmanager
async def lifespan(app: FastAPI):
    Base.metadata.create_all(bind=engine)
    yield


app = FastAPI(title="ArenaHub Rating Service", version="1.0.0", lifespan=lifespan)
router = APIRouter(prefix="/v1")


@app.get("/health", tags=["health"])
def health():
    return {"status": "ok"}


@router.post(
    "/events/match-completed",
    response_model=EventAck,
    status_code=202,
    tags=["events"],
    responses={400: {"model": ErrorOut}},
)
def match_completed(event: MatchCompletedEvent, db: Session = Depends(get_db)):
    if event.team_a_id == event.team_b_id:
        raise HTTPException(status_code=400, detail="Teams must be different")
    if event.winner_team_id not in (None, event.team_a_id, event.team_b_id):
        raise HTTPException(status_code=400, detail="Winner must be one of the teams")
    processed = process_match_completed(db, event)
    return EventAck(match_id=event.match_id, status="processed" if processed else "ignored")


app.include_router(router)
