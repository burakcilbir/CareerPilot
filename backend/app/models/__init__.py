# Importing the models here registers their tables on Base.metadata (needed by Alembic).
from app.models.application import Application, ApplicationEvent, ApplicationStatus, EventType

__all__ = ["Application", "ApplicationEvent", "ApplicationStatus", "EventType"]
