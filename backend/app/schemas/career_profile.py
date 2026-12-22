from datetime import datetime
from typing import Annotated

from pydantic import BaseModel, ConfigDict, Field, field_validator

LIST_FIELDS = (
    "target_titles",
    "keywords",
    "must_have_skills",
    "nice_to_have_skills",
    "languages",
    "locations",
)


class ProfileUpdate(BaseModel):
    """PATCH body. `name` is deliberately absent: the four profiles are fixed."""

    model_config = ConfigDict(str_strip_whitespace=True)

    target_titles: list[str] | None = None
    keywords: list[str] | None = None
    must_have_skills: list[str] | None = None
    nice_to_have_skills: list[str] | None = None
    languages: list[str] | None = None
    locations: list[str] | None = None
    seniority: Annotated[str, Field(max_length=50)] | None = None
    remote_ok: bool | None = None

    @field_validator(*LIST_FIELDS)
    @classmethod
    def clean_list(cls, items):
        if items is None:  # explicit null would hit a NOT NULL column
            raise ValueError("cannot be null")
        # Already stripped by str_strip_whitespace; drop empties and duplicates, keep order.
        return list(dict.fromkeys(item for item in items if item))

    @field_validator("remote_ok")
    @classmethod
    def reject_null_bool(cls, value):
        if value is None:
            raise ValueError("cannot be null")
        return value

    @field_validator("seniority")
    @classmethod
    def blank_is_none(cls, value):
        return value or None


class ProfileRead(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    name: str
    target_titles: list[str]
    keywords: list[str]
    must_have_skills: list[str]
    nice_to_have_skills: list[str]
    languages: list[str]
    locations: list[str]
    seniority: str | None
    remote_ok: bool
    updated_at: datetime
