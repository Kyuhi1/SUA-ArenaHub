from datetime import datetime

from pydantic import BaseModel, ConfigDict


class LogOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    timestamp: datetime
    log_type: str
    url: str
    correlation_id: str
    app_name: str
    message: str
    raw: str


class SavedLogs(BaseModel):
    saved: int


class ErrorOut(BaseModel):
    detail: str
