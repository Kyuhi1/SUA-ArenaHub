import os
from contextlib import asynccontextmanager
from datetime import timedelta

from fastapi import Depends, FastAPI, HTTPException, Query
from fastapi.middleware.cors import CORSMiddleware
from sqlalchemy import select, text
from sqlalchemy.exc import SQLAlchemyError
from sqlalchemy.orm import Session

from .db import Base, engine, get_db
from .models import Heartbeat, utcnow
from .schemas import ErrorOut, HeartbeatIn, HeartbeatOut

TIMEOUT_SECONDS = int(os.getenv("HEARTBEAT_TIMEOUT_SECONDS", "90"))


@asynccontextmanager
async def lifespan(app: FastAPI):
    Base.metadata.create_all(bind=engine)
    yield


app = FastAPI(title="ArenaHub Status Monitor (Brunec)", version="1.0.0", lifespan=lifespan)
app.add_middleware(CORSMiddleware, allow_origins=["*"], allow_methods=["*"], allow_headers=["*"])


@app.get("/health", tags=["health"], responses={503: {"model": ErrorOut}})
def health(db: Session = Depends(get_db)):
    try:
        db.execute(text("SELECT 1"))
    except SQLAlchemyError:
        raise HTTPException(status_code=503, detail="Database is not reachable")
    return {"status": "ok"}


def current_status(heartbeat: Heartbeat) -> HeartbeatOut:
    result = HeartbeatOut.model_validate(heartbeat)
    if heartbeat.cas < utcnow() - timedelta(seconds=TIMEOUT_SECONDS):
        result.status = "DOWN"
    return result


def last_heartbeat(db: Session, ime_storitve: str) -> Heartbeat | None:
    query = (
        select(Heartbeat)
        .where(Heartbeat.ime_storitve == ime_storitve)
        .order_by(Heartbeat.cas.desc(), Heartbeat.id.desc())
        .limit(1)
    )
    return db.scalars(query).first()


@app.post("/heartbeat", response_model=HeartbeatOut, status_code=201, tags=["heartbeat"])
def save_heartbeat(body: HeartbeatIn, db: Session = Depends(get_db)):
    heartbeat = Heartbeat(
        ime_storitve=body.imeStoritve,
        status=body.status.upper(),
        odzivni_cas_ms=body.odzivniCasMs,
        cas=utcnow(),
    )
    db.add(heartbeat)
    db.commit()
    return heartbeat


@app.get("/heartbeat", response_model=list[HeartbeatOut], tags=["heartbeat"])
def all_statuses(db: Session = Depends(get_db)):
    query = (
        select(Heartbeat)
        .distinct(Heartbeat.ime_storitve)
        .order_by(Heartbeat.ime_storitve, Heartbeat.cas.desc(), Heartbeat.id.desc())
    )
    return [current_status(heartbeat) for heartbeat in db.scalars(query).all()]


@app.get("/heartbeat/{imeStoritve}", response_model=HeartbeatOut, tags=["heartbeat"], responses={404: {"model": ErrorOut}})
def service_status(imeStoritve: str, db: Session = Depends(get_db)):
    heartbeat = last_heartbeat(db, imeStoritve)
    if heartbeat is None:
        raise HTTPException(status_code=404, detail="No heartbeat received from this service")
    return current_status(heartbeat)


@app.get("/heartbeat/{imeStoritve}/history", response_model=list[HeartbeatOut], tags=["heartbeat"])
def service_history(imeStoritve: str, limit: int = Query(100, ge=1, le=1000), db: Session = Depends(get_db)):
    query = (
        select(Heartbeat)
        .where(Heartbeat.ime_storitve == imeStoritve)
        .order_by(Heartbeat.cas.desc(), Heartbeat.id.desc())
        .limit(limit)
    )
    return db.scalars(query).all()
