import enum
import uuid
from datetime import datetime, timezone

from sqlalchemy import JSON, DateTime, ForeignKey, Integer, String, Text, Uuid
from sqlalchemy.orm import Mapped, mapped_column

from .db import Base


def utcnow():
    return datetime.now(timezone.utc)


def normalize_game(game: str) -> str:
    """Skupni zapis imena igre v vseh storitvah: velike črke, en presledek (npr. "LEAGUE OF LEGENDS")."""
    return " ".join(game.split()).upper()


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

    id: Mapped[uuid.UUID] = mapped_column(Uuid, primary_key=True, default=uuid.uuid4)
    tournament_id: Mapped[uuid.UUID] = mapped_column(Uuid, index=True)
    round: Mapped[int] = mapped_column(Integer, default=1)
    game: Mapped[str] = mapped_column(String(64), index=True)
    team_a_id: Mapped[uuid.UUID] = mapped_column(Uuid)
    team_a_player_ids: Mapped[list[str] | None] = mapped_column(JSON, nullable=True)
    team_b_id: Mapped[uuid.UUID] = mapped_column(Uuid)
    team_b_player_ids: Mapped[list[str] | None] = mapped_column(JSON, nullable=True)
    status: Mapped[str] = mapped_column(String(32), default=MatchStatus.SCHEDULED.value, index=True)
    scheduled_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True), nullable=True)
    proposed_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True), nullable=True)
    proposed_by_team_id: Mapped[uuid.UUID | None] = mapped_column(Uuid, nullable=True)
    report_a_score_a: Mapped[int | None] = mapped_column(Integer, nullable=True)
    report_a_score_b: Mapped[int | None] = mapped_column(Integer, nullable=True)
    report_b_score_a: Mapped[int | None] = mapped_column(Integer, nullable=True)
    report_b_score_b: Mapped[int | None] = mapped_column(Integer, nullable=True)
    score_a: Mapped[int | None] = mapped_column(Integer, nullable=True)
    score_b: Mapped[int | None] = mapped_column(Integer, nullable=True)
    winner_team_id: Mapped[uuid.UUID | None] = mapped_column(Uuid, nullable=True)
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
    match_id: Mapped[uuid.UUID] = mapped_column(ForeignKey("matches.id", ondelete="CASCADE"), index=True)
    opened_by_team_id: Mapped[uuid.UUID] = mapped_column(Uuid)
    reason: Mapped[str] = mapped_column(Text)
    evidence_url: Mapped[str | None] = mapped_column(String(512), nullable=True)
    status: Mapped[str] = mapped_column(String(16), default=DisputeStatus.OPEN.value)
    resolution: Mapped[str | None] = mapped_column(Text, nullable=True)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utcnow)
