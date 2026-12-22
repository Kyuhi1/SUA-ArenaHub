from datetime import datetime

from pydantic import BaseModel, ConfigDict, Field


class HeartbeatIn(BaseModel):
    imeStoritve: str = Field(min_length=1, max_length=128, examples=["uporabniki-api"])
    status: str = Field(min_length=1, max_length=16, examples=["UP"])
    odzivniCasMs: int = Field(0, ge=0, examples=[42])


class HeartbeatOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    imeStoritve: str = Field(validation_alias="ime_storitve")
    status: str
    odzivniCasMs: int = Field(validation_alias="odzivni_cas_ms")
    cas: datetime


class ErrorOut(BaseModel):
    detail: str
