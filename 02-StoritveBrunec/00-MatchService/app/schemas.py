import uuid
from datetime import datetime

from pydantic import BaseModel, ConfigDict, Field, field_validator

from .models import DisputeStatus, MatchStatus, normalize_game


class ScoreReport(BaseModel):
    score_a: int
    score_b: int


class MatchCreate(BaseModel):
    tournament_id: uuid.UUID
    round: int = Field(1, ge=1)
    game: str = Field(examples=["CS2"])
    team_a_id: uuid.UUID
    team_a_player_ids: list[uuid.UUID] | None = None
    team_b_id: uuid.UUID
    team_b_player_ids: list[uuid.UUID] | None = None

    @field_validator("game")
    @classmethod
    def _normalize_game(cls, value: str) -> str:
        return normalize_game(value)


class MatchOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: uuid.UUID
    tournament_id: uuid.UUID
    round: int
    game: str
    team_a_id: uuid.UUID
    team_a_player_ids: list[uuid.UUID] | None
    team_b_id: uuid.UUID
    team_b_player_ids: list[uuid.UUID] | None
    status: MatchStatus
    scheduled_at: datetime | None
    proposed_at: datetime | None
    proposed_by_team_id: uuid.UUID | None
    report_a: ScoreReport | None
    report_b: ScoreReport | None
    score_a: int | None
    score_b: int | None
    winner_team_id: uuid.UUID | None
    completed_at: datetime | None
    created_at: datetime
    updated_at: datetime


class DisputeOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    match_id: uuid.UUID
    opened_by_team_id: uuid.UUID
    reason: str
    evidence_url: str | None
    status: DisputeStatus
    resolution: str | None
    created_at: datetime


class ErrorOut(BaseModel):
    detail: str


class ScheduleProposal(BaseModel):
    team_id: uuid.UUID
    proposed_at: datetime


class ScheduleConfirm(BaseModel):
    team_id: uuid.UUID


class ResultReport(BaseModel):
    team_id: uuid.UUID
    score_a: int = Field(ge=0)
    score_b: int = Field(ge=0)


class DisputeCreate(BaseModel):
    team_id: uuid.UUID
    reason: str = Field(min_length=1)
    evidence_url: str | None = Field(None, examples=["https://www.twitch.tv/videos/123456789"])


class DisputeResolve(BaseModel):
    resolution: str | None = None
    rematch: bool = False
    score_a: int | None = Field(None, ge=0)
    score_b: int | None = Field(None, ge=0)


class ForfeitRequest(BaseModel):
    team_id: uuid.UUID
