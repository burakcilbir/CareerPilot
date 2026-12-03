from collections.abc import Iterator

import pytest
from sqlalchemy import create_engine
from sqlalchemy.engine import make_url
from sqlalchemy.exc import OperationalError
from sqlalchemy.orm import Session

from app.config import Settings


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


@pytest.fixture(scope="session")
def test_engine():
    url = Settings().test_database_url
    assert_test_database(url)
    engine = create_engine(url)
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
        pytest.fail(
            "PostgreSQL'e bağlanılamadı — Postgres.app çalışıyor mu? "
            "(careerpilot_test veritabanı var mı?)",
            pytrace=False,
        )
    transaction = connection.begin()
    session = Session(bind=connection, join_transaction_mode="create_savepoint")
    try:
        yield session
    finally:
        session.close()
        transaction.rollback()
        connection.close()
