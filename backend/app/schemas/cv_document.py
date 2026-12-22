from datetime import datetime
from typing import Annotated

from pydantic import BaseModel, ConfigDict, Field, computed_field, field_validator

from app.services.cv_text import has_enough_text

Title = Annotated[str, Field(min_length=1, max_length=200)]


class CvUpdate(BaseModel):
    model_config = ConfigDict(str_strip_whitespace=True)

    title: Title | None = None
    raw_text: str | None = None
    is_master: bool | None = None

    @field_validator("title", "raw_text", mode="before")
    @classmethod
    def strip_nul(cls, value):
        # Pasted text can carry NUL, which Postgres text columns reject (would be a 500).
        return value.replace("\x00", "") if isinstance(value, str) else value

    @field_validator("title", "raw_text", "is_master")
    @classmethod
    def reject_explicit_null(cls, value):
        if value is None:
            raise ValueError("cannot be null")
        return value


class CvSummary(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    title: str
    filename: str
    is_master: bool
    created_at: datetime
    updated_at: datetime
    # Loaded for the flag only; excluded from the summary's JSON.
    raw_text: str = Field(exclude=True)

    @computed_field
    @property
    def text_extracted(self) -> bool:
        return has_enough_text(self.raw_text)


class CvRead(CvSummary):
    raw_text: str
