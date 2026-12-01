from contextlib import asynccontextmanager

from fastapi import FastAPI

from .db import Base, engine
from . import models


@asynccontextmanager
async def lifespan(app: FastAPI):
    Base.metadata.create_all(bind=engine)
    yield


app = FastAPI(title="ArenaHub Rating Service", version="1.0.0", lifespan=lifespan)


@app.get("/health", tags=["health"])
def health():
    return {"status": "ok"}
