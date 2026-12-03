from typing import Annotated

from fastapi import APIRouter, Depends, HTTPException, Path, Response, status
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.db import get_db
from app.models import Application, ApplicationEvent, ApplicationStatus
from app.schemas.application import (
    ApplicationCreate,
    ApplicationRead,
    ApplicationUpdate,
    EventCreate,
    EventRead,
)

router = APIRouter(prefix="/applications", tags=["applications"])

DbSession = Annotated[Session, Depends(get_db)]
# Postgres INTEGER range: larger ids would raise a DB error (500) instead of a clean 422.
DbId = Annotated[int, Path(gt=0, le=2**31 - 1)]


def _get_or_404(db: Session, application_id: int) -> Application:
    application = db.get(Application, application_id)
    if application is None:
        raise HTTPException(status_code=404, detail="Application not found")
    return application


@router.post("", response_model=ApplicationRead, status_code=status.HTTP_201_CREATED)
def create_application(body: ApplicationCreate, db: DbSession) -> Application:
    application = Application(**body.model_dump())
    db.add(application)
    db.commit()
    db.refresh(application)  # load server-generated id/created_at
    return application


@router.get("", response_model=list[ApplicationRead])
def list_applications(db: DbSession, status: ApplicationStatus | None = None) -> list[Application]:
    query = select(Application).order_by(Application.created_at.desc(), Application.id.desc())
    if status is not None:
        query = query.where(Application.status == status)
    return list(db.scalars(query))


@router.get("/{application_id}", response_model=ApplicationRead)
def get_application(application_id: DbId, db: DbSession) -> Application:
    return _get_or_404(db, application_id)


@router.patch("/{application_id}", response_model=ApplicationRead)
def update_application(application_id: DbId, body: ApplicationUpdate, db: DbSession) -> Application:
    application = _get_or_404(db, application_id)
    # exclude_unset: only fields the client actually sent; omitted fields stay unchanged.
    for field, value in body.model_dump(exclude_unset=True).items():
        setattr(application, field, value)
    db.commit()
    db.refresh(application)
    return application


@router.delete("/{application_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_application(application_id: DbId, db: DbSession) -> Response:
    db.delete(_get_or_404(db, application_id))
    db.commit()
    return Response(status_code=status.HTTP_204_NO_CONTENT)


@router.post(
    "/{application_id}/events", response_model=EventRead, status_code=status.HTTP_201_CREATED
)
def create_event(application_id: DbId, body: EventCreate, db: DbSession) -> ApplicationEvent:
    _get_or_404(db, application_id)
    event = ApplicationEvent(application_id=application_id, **body.model_dump())
    db.add(event)
    db.commit()
    db.refresh(event)
    return event


@router.get("/{application_id}/events", response_model=list[EventRead])
def list_events(application_id: DbId, db: DbSession) -> list[ApplicationEvent]:
    _get_or_404(db, application_id)
    query = (
        select(ApplicationEvent)
        .where(ApplicationEvent.application_id == application_id)
        .order_by(
            ApplicationEvent.scheduled_at.asc().nulls_last(),
            ApplicationEvent.created_at,
            ApplicationEvent.id,
        )
    )
    return list(db.scalars(query))


@router.delete("/{application_id}/events/{event_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_event(application_id: DbId, event_id: DbId, db: DbSession) -> Response:
    event = db.get(ApplicationEvent, event_id)
    # Same 404 whether the event is missing or belongs to another application.
    if event is None or event.application_id != application_id:
        raise HTTPException(status_code=404, detail="Event not found")
    db.delete(event)
    db.commit()
    return Response(status_code=status.HTTP_204_NO_CONTENT)
