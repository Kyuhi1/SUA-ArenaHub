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


class MatchCompletedEvent(BaseModel):
    event_id: str | None = None
    match_id: int
    tournament_id: int | None = None
    round: int | None = None
    game: str = Field(examples=["CS2"])
    team_a_id: int
    team_a_name: str | None = None
    team_a_player_ids: list[int] | None = None
    team_b_id: int
    team_b_name: str | None = None
    team_b_player_ids: list[int] | None = None
    score_a: int
    score_b: int
    winner_team_id: int | None = None
    completed_at: datetime


class EventAck(BaseModel):
    match_id: int
    status: str = Field(examples=["processed", "ignored"])


class LeaderboardEntry(RatingOut):
    rank: int


class DecayResult(BaseModel):
    days: int
    amount: int
    affected: int
    ratings: list[RatingOut]
