from typing import Annotated

from fastapi import APIRouter, Depends, HTTPException, Response, status
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.db import get_db
from app.models import Application, ApplicationStatus
from app.schemas.application import ApplicationCreate, ApplicationRead, ApplicationUpdate

router = APIRouter(prefix="/applications", tags=["applications"])

DbSession = Annotated[Session, Depends(get_db)]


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
def get_application(application_id: int, db: DbSession) -> Application:
    return _get_or_404(db, application_id)


@router.patch("/{application_id}", response_model=ApplicationRead)
def update_application(application_id: int, body: ApplicationUpdate, db: DbSession) -> Application:
    application = _get_or_404(db, application_id)
    # exclude_unset: only fields the client actually sent; omitted fields stay unchanged.
    for field, value in body.model_dump(exclude_unset=True).items():
        setattr(application, field, value)
    db.commit()
    db.refresh(application)
    return application


@router.delete("/{application_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_application(application_id: int, db: DbSession) -> Response:
    db.delete(_get_or_404(db, application_id))
    db.commit()
    return Response(status_code=status.HTTP_204_NO_CONTENT)
