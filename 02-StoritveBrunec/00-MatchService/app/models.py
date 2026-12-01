import enum
from datetime import datetime, timezone

from sqlalchemy import JSON, DateTime, ForeignKey, Integer, String, Text
from sqlalchemy.orm import Mapped, mapped_column

from .db import Base


def utcnow():
    return datetime.now(timezone.utc)


class MatchStatus(str, enum.Enum):
    SCHEDULED = "SCHEDULED"
    READY = "READY"
    IN_PROGRESS = "IN_PROGRESS"
    AWAITING_CONFIRMATION = "AWAITING_CONFIRMATION"
    COMPLETED = "COMPLETED"
    DISPUTED = "DISPUTED"


class DisputeStatus(str, enum.Enum):
    OPEN = "OPEN"
    RESOLVED = "RESOLVED"


class Match(Base):
    __tablename__ = "matches"

    id: Mapped[int] = mapped_column(primary_key=True)
    tournament_id: Mapped[int] = mapped_column(Integer, index=True)
    round: Mapped[int] = mapped_column(Integer, default=1)
    game: Mapped[str] = mapped_column(String(64), index=True)
    team_a_id: Mapped[int] = mapped_column(Integer)
    team_a_name: Mapped[str | None] = mapped_column(String(128), nullable=True)
    team_a_player_ids: Mapped[list[int] | None] = mapped_column(JSON, nullable=True)
    team_b_id: Mapped[int] = mapped_column(Integer)
    team_b_name: Mapped[str | None] = mapped_column(String(128), nullable=True)
    team_b_player_ids: Mapped[list[int] | None] = mapped_column(JSON, nullable=True)
    status: Mapped[str] = mapped_column(String(32), default=MatchStatus.SCHEDULED.value, index=True)
    scheduled_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True), nullable=True)
    proposed_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True), nullable=True)
    proposed_by_team_id: Mapped[int | None] = mapped_column(Integer, nullable=True)
    report_a_score_a: Mapped[int | None] = mapped_column(Integer, nullable=True)
    report_a_score_b: Mapped[int | None] = mapped_column(Integer, nullable=True)
    report_b_score_a: Mapped[int | None] = mapped_column(Integer, nullable=True)
    report_b_score_b: Mapped[int | None] = mapped_column(Integer, nullable=True)
    score_a: Mapped[int | None] = mapped_column(Integer, nullable=True)
    score_b: Mapped[int | None] = mapped_column(Integer, nullable=True)
    winner_team_id: Mapped[int | None] = mapped_column(Integer, nullable=True)
    completed_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True), nullable=True)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utcnow)
    updated_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utcnow, onupdate=utcnow)

    @property
    def report_a(self):
        if self.report_a_score_a is None:
            return None
        return {"score_a": self.report_a_score_a, "score_b": self.report_a_score_b}

    @property
    def report_b(self):
        if self.report_b_score_a is None:
            return None
        return {"score_a": self.report_b_score_a, "score_b": self.report_b_score_b}


class Dispute(Base):
    __tablename__ = "disputes"

    id: Mapped[int] = mapped_column(primary_key=True)
    match_id: Mapped[int] = mapped_column(ForeignKey("matches.id", ondelete="CASCADE"), index=True)
    opened_by_team_id: Mapped[int] = mapped_column(Integer)
    reason: Mapped[str] = mapped_column(Text)
    evidence_url: Mapped[str | None] = mapped_column(String(512), nullable=True)
    status: Mapped[str] = mapped_column(String(16), default=DisputeStatus.OPEN.value)
    resolution: Mapped[str | None] = mapped_column(Text, nullable=True)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utcnow)
