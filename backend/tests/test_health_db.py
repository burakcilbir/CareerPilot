import pytest
from fastapi.testclient import TestClient
from sqlalchemy import create_engine
from sqlalchemy.orm import Session

from app.db import get_db
from app.main import app

client = TestClient(app)


@pytest.fixture
def dead_db():
    """Make /health/db use a real engine pointed at a closed port (connection refused)."""
    engine = create_engine("postgresql+psycopg://localhost:1/nope")
    session = Session(bind=engine)
    app.dependency_overrides[get_db] = lambda: session
    try:
        yield
    finally:
        app.dependency_overrides.clear()
        session.close()
        engine.dispose()


def test_health_db_ok(db_session):
    app.dependency_overrides[get_db] = lambda: db_session
    try:
        response = client.get("/health/db")
        assert response.status_code == 200
        assert response.json() == {"database": "ok"}
    finally:
        app.dependency_overrides.clear()


def test_health_db_unavailable_returns_503_without_details(dead_db):
    response = client.get("/health/db")
    assert response.status_code == 503
    assert response.json() == {"database": "unavailable"}


def test_health_db_logs_failure_server_side(dead_db, caplog):
    client.get("/health/db")
    assert any(r.levelname == "WARNING" and "health" in r.name for r in caplog.records)
