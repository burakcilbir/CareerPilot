from fastapi.testclient import TestClient
from sqlalchemy import create_engine
from sqlalchemy.orm import Session

from app.db import get_db
from app.main import app

client = TestClient(app)


def test_health_db_ok(db_session):
    app.dependency_overrides[get_db] = lambda: db_session
    try:
        response = client.get("/health/db")
        assert response.status_code == 200
        assert response.json() == {"database": "ok"}
    finally:
        app.dependency_overrides.clear()


def test_health_db_unavailable_returns_503_without_details():
    # Real engine pointed at a closed port: connection is refused.
    dead = Session(bind=create_engine("postgresql+psycopg://localhost:1/nope"))
    app.dependency_overrides[get_db] = lambda: dead
    try:
        response = client.get("/health/db")
        assert response.status_code == 503
        assert response.json() == {"database": "unavailable"}
    finally:
        app.dependency_overrides.clear()
