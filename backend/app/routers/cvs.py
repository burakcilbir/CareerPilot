from pathlib import PurePath
from typing import Annotated
from urllib.parse import quote

from fastapi import (
    APIRouter,
    Depends,
    File,
    Form,
    HTTPException,
    Path,
    Response,
    UploadFile,
    status,
)
from sqlalchemy import func, select, update
from sqlalchemy.orm import Session, undefer

from app.db import get_db
from app.models import CvDocument
from app.schemas.cv_document import CvRead, CvSummary, CvUpdate
from app.services.cv_text import MAX_BYTES, InvalidPdf, extract_text

router = APIRouter(prefix="/cvs", tags=["cvs"])

DbSession = Annotated[Session, Depends(get_db)]
DbId = Annotated[int, Path(gt=0, le=2**31 - 1)]


def _get_or_404(db: Session, cv_id: int) -> CvDocument:
    cv = db.get(CvDocument, cv_id)
    if cv is None:
        raise HTTPException(status_code=404, detail="CV not found")
    return cv


def _clear_other_masters(db: Session, keep_id: int | None) -> None:
    # Runs before the new master is set, so the unique index never sees two.
    query = update(CvDocument).where(CvDocument.is_master).values(is_master=False)
    if keep_id is not None:
        query = query.where(CvDocument.id != keep_id)
    db.execute(query)


@router.post("", response_model=CvRead, status_code=status.HTTP_201_CREATED)
def upload_cv(
    file: Annotated[UploadFile, File()],
    db: DbSession,
    title: Annotated[str | None, Form()] = None,
) -> CvDocument:
    # Read one byte past the limit: enough to tell "too big" without holding more.
    data = file.file.read(MAX_BYTES + 1)
    try:
        raw_text = extract_text(data)
    except InvalidPdf as exc:
        raise HTTPException(status_code=422, detail=str(exc)) from exc
    filename = file.filename or "cv.pdf"
    title = (title or "").strip() or PurePath(filename).stem
    is_first = db.scalar(select(func.count()).select_from(CvDocument)) == 0
    cv = CvDocument(
        title=title[:200],
        filename=filename[:255],
        file_data=data,
        raw_text=raw_text,
        is_master=is_first,
    )
    db.add(cv)
    db.commit()
    db.refresh(cv)
    return cv


@router.get("", response_model=list[CvSummary])
def list_cvs(db: DbSession) -> list[CvDocument]:
    query = select(CvDocument).order_by(CvDocument.created_at.desc(), CvDocument.id.desc())
    return list(db.scalars(query))


@router.get("/{cv_id}", response_model=CvRead)
def get_cv(cv_id: DbId, db: DbSession) -> CvDocument:
    return _get_or_404(db, cv_id)


@router.patch("/{cv_id}", response_model=CvRead)
def update_cv(cv_id: DbId, body: CvUpdate, db: DbSession) -> CvDocument:
    cv = _get_or_404(db, cv_id)
    changes = body.model_dump(exclude_unset=True)
    if changes.get("is_master"):
        _clear_other_masters(db, keep_id=cv.id)
    for field, value in changes.items():
        setattr(cv, field, value)
    db.commit()
    db.refresh(cv)
    return cv


@router.delete("/{cv_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_cv(cv_id: DbId, db: DbSession) -> Response:
    db.delete(_get_or_404(db, cv_id))
    db.commit()
    return Response(status_code=status.HTTP_204_NO_CONTENT)


@router.get("/{cv_id}/file")
def download_cv(cv_id: DbId, db: DbSession) -> Response:
    cv = db.get(CvDocument, cv_id, options=[undefer(CvDocument.file_data)])
    if cv is None:
        raise HTTPException(status_code=404, detail="CV not found")
    # RFC 5987: headers are ASCII, so a Turkish filename goes percent-encoded in filename*.
    disposition = f"attachment; filename=\"cv.pdf\"; filename*=UTF-8''{quote(cv.filename)}"
    return Response(
        content=cv.file_data,
        media_type="application/pdf",
        headers={"Content-Disposition": disposition},
    )
