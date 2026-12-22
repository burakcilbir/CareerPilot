import logging
from typing import Annotated

from fastapi import Depends, FastAPI
from fastapi.responses import JSONResponse
from sqlalchemy import text
from sqlalchemy.exc import SQLAlchemyError
from sqlalchemy.orm import Session

from app.config import Settings, get_settings
from app.db import get_db
from app.routers import applications, cvs, profiles

logger = logging.getLogger("app.health")

app = FastAPI(title=get_settings().app_name)
app.include_router(applications.router)
app.include_router(profiles.router)
app.include_router(cvs.router)


@app.get("/health")
def health(settings: Annotated[Settings, Depends(get_settings)]) -> dict[str, str]:
    return {"status": "ok", "app": settings.app_name, "environment": settings.environment}


@app.get("/health/db")
def health_db(db: Annotated[Session, Depends(get_db)]) -> JSONResponse:
    try:
        db.execute(text("SELECT 1"))
    except SQLAlchemyError:
        # Never echo the exception: it can contain the connection URL. Log it server-side only.
        logger.warning("Database health check failed", exc_info=True)
        return JSONResponse(status_code=503, content={"database": "unavailable"})
    return JSONResponse(content={"database": "ok"})
