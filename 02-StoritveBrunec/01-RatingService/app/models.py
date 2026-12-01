import enum
import uuid
from datetime import datetime, timezone

from sqlalchemy import DateTime, ForeignKey, Integer, String, Uuid
from sqlalchemy.orm import Mapped, mapped_column

from .db import Base

INITIAL_RATING = 1000
PROVISIONAL_GAMES = 10


def utcnow():
    return datetime.now(timezone.utc)


def normalize_game(game: str) -> str:
    """Skupni zapis imena igre v vseh storitvah: velike črke, en presledek (npr. "LEAGUE OF LEGENDS")."""
    return " ".join(game.split()).upper()


class EntityType(str, enum.Enum):
    TEAM = "TEAM"
    PLAYER = "PLAYER"


class SeasonStatus(str, enum.Enum):
    ACTIVE = "ACTIVE"
    CLOSED = "CLOSED"


class Season(Base):
    __tablename__ = "seasons"

    id: Mapped[int] = mapped_column(primary_key=True)
    name: Mapped[str] = mapped_column(String(128))
    game: Mapped[str] = mapped_column(String(64), index=True)
    status: Mapped[str] = mapped_column(String(16), default=SeasonStatus.ACTIVE.value)
    started_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utcnow)
    ended_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True), nullable=True)


class Rating(Base):
    __tablename__ = "ratings"

    id: Mapped[int] = mapped_column(primary_key=True)
    entity_type: Mapped[str] = mapped_column(String(16), index=True)
    entity_id: Mapped[uuid.UUID] = mapped_column(Uuid, index=True)
    game: Mapped[str] = mapped_column(String(64), index=True)
    season_id: Mapped[int | None] = mapped_column(ForeignKey("seasons.id"), nullable=True, index=True)
    rating: Mapped[int] = mapped_column(Integer, default=INITIAL_RATING)
    games_played: Mapped[int] = mapped_column(Integer, default=0)
    wins: Mapped[int] = mapped_column(Integer, default=0)
    losses: Mapped[int] = mapped_column(Integer, default=0)
    last_played_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True), nullable=True)

    @property
    def provisional(self) -> bool:
        return self.games_played < PROVISIONAL_GAMES


class RatingHistory(Base):
    __tablename__ = "rating_history"

    id: Mapped[int] = mapped_column(primary_key=True)
    entity_type: Mapped[str] = mapped_column(String(16), index=True)
    entity_id: Mapped[uuid.UUID] = mapped_column(Uuid, index=True)
    game: Mapped[str] = mapped_column(String(64))
    season_id: Mapped[int | None] = mapped_column(ForeignKey("seasons.id"), nullable=True)
    old_rating: Mapped[int] = mapped_column(Integer)
    new_rating: Mapped[int] = mapped_column(Integer)
    match_id: Mapped[uuid.UUID | None] = mapped_column(Uuid, nullable=True, index=True)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utcnow)
