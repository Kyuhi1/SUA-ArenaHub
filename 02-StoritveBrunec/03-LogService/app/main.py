from contextlib import asynccontextmanager
from datetime import date, datetime, time, timezone

import pika.exceptions
from fastapi import Depends, FastAPI, HTTPException, Response
from sqlalchemy import delete, select, text
from sqlalchemy.exc import SQLAlchemyError
from sqlalchemy.orm import Session

from .broker import move_logs_to_database
from .db import Base, engine, get_db
from .models import LogEntry
from .monitoring import start_monitoring
from .schemas import ErrorOut, LogOut, SavedLogs


@asynccontextmanager
async def lifespan(app: FastAPI):
    Base.metadata.create_all(bind=engine)
    start_monitoring()
    yield


app = FastAPI(title="ArenaHub Log Service (Brunec)", version="1.0.0", lifespan=lifespan)


@app.get("/health", tags=["health"], responses={503: {"model": ErrorOut}})
def health(db: Session = Depends(get_db)):
    try:
        db.execute(text("SELECT 1"))
    except SQLAlchemyError:
        raise HTTPException(status_code=503, detail="Database is not reachable")
    return {"status": "ok"}


@app.post("/logs", response_model=SavedLogs, tags=["logs"], responses={503: {"model": ErrorOut}})
def save_logs(db: Session = Depends(get_db)):
    try:
        saved = move_logs_to_database(db)
    except (pika.exceptions.AMQPError, OSError):
        raise HTTPException(status_code=503, detail="RabbitMQ is not reachable")
    print(f"Prenesenih logov iz brunec.logging: {saved}", flush=True)
    return SavedLogs(saved=saved)


@app.get("/logs/{datumOd}/{datumDo}", response_model=list[LogOut], tags=["logs"], responses={400: {"model": ErrorOut}})
def read_logs(datumOd: date, datumDo: date, db: Session = Depends(get_db)):
    if datumOd > datumDo:
        raise HTTPException(status_code=400, detail="datumOd must not be after datumDo")
    start = datetime.combine(datumOd, time.min, timezone.utc)
    end = datetime.combine(datumDo, time.max, timezone.utc)
    query = (
        select(LogEntry)
        .where(LogEntry.timestamp >= start, LogEntry.timestamp <= end)
        .order_by(LogEntry.timestamp, LogEntry.id)
    )
    return db.scalars(query).all()


@app.delete("/logs", status_code=204, tags=["logs"])
def delete_logs(db: Session = Depends(get_db)):
    db.execute(delete(LogEntry))
    db.commit()
    return Response(status_code=204)
