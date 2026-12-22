# Importing the models here registers their tables on Base.metadata (needed by Alembic).
from app.models.application import Application, ApplicationEvent, ApplicationStatus, EventType
from app.models.career_profile import CareerProfile

__all__ = ["Application", "ApplicationEvent", "ApplicationStatus", "CareerProfile", "EventType"]
