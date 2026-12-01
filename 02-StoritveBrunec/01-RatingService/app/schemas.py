from datetime import datetime

from pydantic import BaseModel, ConfigDict, Field

from .models import EntityType, SeasonStatus


class RatingOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    entity_type: EntityType
    entity_id: int
    entity_name: str | None
    game: str
    season_id: int | None
    rating: int
    games_played: int
    wins: int
    losses: int
    last_played_at: datetime | None
    provisional: bool


class RatingHistoryOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    entity_type: EntityType
    entity_id: int
    game: str
    season_id: int | None
    old_rating: int
    new_rating: int
    match_id: int | None
    created_at: datetime


class SeasonCreate(BaseModel):
    name: str = Field(min_length=1, examples=["Season 2"])
    game: str = Field(examples=["CS2"])


class SeasonOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    name: str
    game: str
    status: SeasonStatus
    started_at: datetime
    ended_at: datetime | None


class ErrorOut(BaseModel):
    detail: str
