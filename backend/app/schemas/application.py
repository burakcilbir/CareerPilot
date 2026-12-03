from datetime import date, datetime
from typing import Annotated

from pydantic import AwareDatetime, BaseModel, ConfigDict, Field, field_validator

from app.models import ApplicationStatus, EventType

# str_strip_whitespace runs before min_length, so "   " is rejected as empty.
Text200 = Annotated[str, Field(min_length=1, max_length=200)]


class ApplicationCreate(BaseModel):
    model_config = ConfigDict(str_strip_whitespace=True)

    company: Text200
    position: Text200
    status: ApplicationStatus = ApplicationStatus.DRAFT
    applied_at: date | None = None
    notes: str | None = None


class ApplicationUpdate(BaseModel):
    """PATCH body: every field optional; only fields sent are applied."""

    model_config = ConfigDict(str_strip_whitespace=True)

    company: Text200 | None = None
    position: Text200 | None = None
    status: ApplicationStatus | None = None
    applied_at: date | None = None
    notes: str | None = None

    @field_validator("company", "position", "status")
    @classmethod
    def reject_explicit_null(cls, value):
        # Omitted fields keep their default (validators don't run on defaults);
        # an explicit null would hit a NOT NULL column, so reject it as 422 instead of a 500.
        if value is None:
            raise ValueError("cannot be null")
        return value


class ApplicationRead(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    company: str
    position: str
    status: ApplicationStatus
    applied_at: date | None
    notes: str | None
    created_at: datetime
    updated_at: datetime


class EventCreate(BaseModel):
    model_config = ConfigDict(str_strip_whitespace=True)

    type: EventType
    # AwareDatetime requires an offset (e.g. +03:00): avoids mixing up Turkey vs abroad times.
    scheduled_at: AwareDatetime | None = None
    notes: str | None = None


class EventRead(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    application_id: int
    type: EventType
    scheduled_at: datetime | None
    notes: str | None
    created_at: datetime
