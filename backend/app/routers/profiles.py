from typing import Annotated

from fastapi import APIRouter, Depends, HTTPException, Path
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.db import get_db
from app.models import CareerProfile
from app.schemas.career_profile import ProfileRead, ProfileUpdate

router = APIRouter(prefix="/profiles", tags=["profiles"])

DbSession = Annotated[Session, Depends(get_db)]
DbId = Annotated[int, Path(gt=0, le=2**31 - 1)]


@router.get("", response_model=list[ProfileRead])
def list_profiles(db: DbSession) -> list[CareerProfile]:
    return list(db.scalars(select(CareerProfile).order_by(CareerProfile.id)))


@router.patch("/{profile_id}", response_model=ProfileRead)
def update_profile(profile_id: DbId, body: ProfileUpdate, db: DbSession) -> CareerProfile:
    profile = db.get(CareerProfile, profile_id)
    if profile is None:
        raise HTTPException(status_code=404, detail="Profile not found")
    for field, value in body.model_dump(exclude_unset=True).items():
        setattr(profile, field, value)
    db.commit()
    db.refresh(profile)
    return profile
