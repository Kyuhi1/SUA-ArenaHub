from datetime import datetime

from pydantic import BaseModel, ConfigDict, Field

from .models import DisputeStatus, MatchStatus


class ScoreReport(BaseModel):
    score_a: int
    score_b: int


class MatchCreate(BaseModel):
    tournament_id: int
    round: int = Field(1, ge=1)
    game: str = Field(examples=["CS2"])
    team_a_id: int
    team_a_name: str | None = None
    team_a_player_ids: list[int] | None = None
    team_b_id: int
    team_b_name: str | None = None
    team_b_player_ids: list[int] | None = None


class MatchOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    tournament_id: int
    round: int
    game: str
    team_a_id: int
    team_a_name: str | None
    team_a_player_ids: list[int] | None
    team_b_id: int
    team_b_name: str | None
    team_b_player_ids: list[int] | None
    status: MatchStatus
    scheduled_at: datetime | None
    proposed_at: datetime | None
    proposed_by_team_id: int | None
    report_a: ScoreReport | None
    report_b: ScoreReport | None
    score_a: int | None
    score_b: int | None
    winner_team_id: int | None
    completed_at: datetime | None
    created_at: datetime
    updated_at: datetime


class DisputeOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    match_id: int
    opened_by_team_id: int
    reason: str
    evidence_url: str | None
    status: DisputeStatus
    resolution: str | None
    created_at: datetime


class ErrorOut(BaseModel):
    detail: str


class ScheduleProposal(BaseModel):
    team_id: int
    proposed_at: datetime


class ScheduleConfirm(BaseModel):
    team_id: int


class ResultReport(BaseModel):
    team_id: int
    score_a: int = Field(ge=0)
    score_b: int = Field(ge=0)


class DisputeCreate(BaseModel):
    team_id: int
    reason: str = Field(min_length=1)
    evidence_url: str | None = Field(None, examples=["https://www.twitch.tv/videos/123456789"])


class DisputeResolve(BaseModel):
    resolution: str | None = None
    rematch: bool = False
    score_a: int | None = Field(None, ge=0)
    score_b: int | None = Field(None, ge=0)


class ForfeitRequest(BaseModel):
    team_id: int
