from datetime import datetime

from sqlalchemy import Boolean, DateTime, String, Text, func
from sqlalchemy.dialects.postgresql import ARRAY
from sqlalchemy.orm import Mapped, mapped_column

from app.db import Base


def _text_list() -> Mapped[list[str]]:
    return mapped_column(ARRAY(Text), default=list, server_default="{}")


class CareerProfile(Base):
    """One of the four fixed career directions; rows are seeded by the migration."""

    __tablename__ = "career_profiles"

    id: Mapped[int] = mapped_column(primary_key=True)
    name: Mapped[str] = mapped_column(String(50), unique=True)
    target_titles: Mapped[list[str]] = _text_list()
    keywords: Mapped[list[str]] = _text_list()
    must_have_skills: Mapped[list[str]] = _text_list()
    nice_to_have_skills: Mapped[list[str]] = _text_list()
    languages: Mapped[list[str]] = _text_list()
    locations: Mapped[list[str]] = _text_list()
    seniority: Mapped[str | None] = mapped_column(String(50))
    remote_ok: Mapped[bool] = mapped_column(Boolean, default=True, server_default="true")
    updated_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), server_default=func.now(), onupdate=func.now()
    )
