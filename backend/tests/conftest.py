from collections.abc import Iterator
from pathlib import Path

import pytest
from alembic.config import Config
from fastapi.testclient import TestClient
from sqlalchemy import create_engine
from sqlalchemy.engine import make_url
from sqlalchemy.exc import OperationalError
from sqlalchemy.orm import Session

from alembic import command
from app.config import Settings
from app.db import get_db
from app.main import app


@pytest.fixture(autouse=True)
def isolate_settings_env(monkeypatch):
    # Shell variables would override defaults and .env values in Settings tests.
    # Note: app.main still reads the real .env at import; a broken .env fails loudly on purpose.
    monkeypatch.delenv("APP_NAME", raising=False)
    monkeypatch.delenv("ENVIRONMENT", raising=False)
    monkeypatch.delenv("DATABASE_URL", raising=False)
    monkeypatch.delenv("TEST_DATABASE_URL", raising=False)


def assert_test_database(url: str) -> None:
    """Safety lock: tests must never touch a non-test database."""
    name = make_url(url).database or ""
    if not name.endswith("_test"):
        raise RuntimeError(f"Refusing to run tests against database {name!r}")


DB_DOWN_MESSAGE = (
    "PostgreSQL'e bağlanılamadı — Postgres.app çalışıyor mu? (careerpilot_test veritabanı var mı?)"
)


@pytest.fixture(scope="session")
def alembic_config() -> Config:
    url = Settings().test_database_url
    assert_test_database(url)
    cfg = Config(Path(__file__).parents[1] / "alembic.ini")
    cfg.set_main_option("sqlalchemy.url", url)
    return cfg


@pytest.fixture(scope="session")
def test_engine(alembic_config):
    # Build the test schema with the real migrations, so tests exercise what production runs.
    try:
        command.upgrade(alembic_config, "head")
        failed = False
    except OperationalError:
        failed = True
    if failed:  # fail outside except: no chained psycopg traceback
        pytest.fail(DB_DOWN_MESSAGE, pytrace=False)
    engine = create_engine(alembic_config.get_main_option("sqlalchemy.url"))
    yield engine
    engine.dispose()


@pytest.fixture
def db_session(test_engine) -> Iterator[Session]:
    # Each test runs inside an outer transaction that is rolled back afterwards,
    # so tests leave no data behind and cannot affect each other.
    try:
        connection = test_engine.connect()
    except OperationalError:
        connection = None
    if connection is None:  # fail outside except: no chained psycopg traceback
        pytest.fail(DB_DOWN_MESSAGE, pytrace=False)
    transaction = connection.begin()
    session = Session(bind=connection, join_transaction_mode="create_savepoint")
    try:
        yield session
    finally:
        session.close()
        transaction.rollback()
        connection.close()


@pytest.fixture
def client(db_session) -> Iterator[TestClient]:
    """API client whose requests use the rolled-back test session."""
    app.dependency_overrides[get_db] = lambda: db_session
    try:
        yield TestClient(app)
    finally:
        app.dependency_overrides.clear()
