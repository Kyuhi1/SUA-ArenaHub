from datetime import datetime, timezone

from sqlalchemy import DateTime, Integer, String
from sqlalchemy.orm import Mapped, mapped_column

from .db import Base


def utcnow():
    return datetime.now(timezone.utc)


class Heartbeat(Base):
    __tablename__ = "heartbeats"

    id: Mapped[int] = mapped_column(primary_key=True)
    ime_storitve: Mapped[str] = mapped_column(String(128), index=True)
    status: Mapped[str] = mapped_column(String(16))
    odzivni_cas_ms: Mapped[int] = mapped_column(Integer, default=0)
    cas: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utcnow, index=True)
