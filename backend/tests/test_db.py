import pytest
from sqlalchemy import text

from tests.conftest import assert_test_database


def test_db_session_runs_query(db_session):
    assert db_session.execute(text("SELECT 1")).scalar_one() == 1


def test_db_session_uses_test_database(db_session, test_engine):
    current = db_session.execute(text("SELECT current_database()")).scalar_one()
    assert current == test_engine.url.database and current.endswith("_test")


def test_refuses_non_test_database():
    with pytest.raises(RuntimeError):
        assert_test_database("postgresql+psycopg://localhost:5432/careerpilot")
