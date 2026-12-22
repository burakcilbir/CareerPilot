from datetime import datetime

from sqlalchemy import Boolean, DateTime, Index, LargeBinary, String, Text, func, text
from sqlalchemy.orm import Mapped, mapped_column

from app.db import Base


class CvDocument(Base):
    __tablename__ = "cv_documents"
    # At most one master CV: a unique index over only the rows where is_master is true.
    __table_args__ = (
        Index(
            "uq_cv_documents_master", "is_master", unique=True, postgresql_where=text("is_master")
        ),
    )

    id: Mapped[int] = mapped_column(primary_key=True)
    title: Mapped[str] = mapped_column(String(200))
    filename: Mapped[str] = mapped_column(String(255))
    # The original PDF, kept in Postgres so it lives in the same backed-up volume as everything
    # else. Deferred: lists and detail views never load the bytes unless asked.
    file_data: Mapped[bytes] = mapped_column(LargeBinary, deferred=True)
    raw_text: Mapped[str] = mapped_column(Text, default="", server_default="")
    is_master: Mapped[bool] = mapped_column(Boolean, default=False, server_default="false")
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), server_default=func.now())
    updated_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), server_default=func.now(), onupdate=func.now()
    )
