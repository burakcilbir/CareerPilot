import pytest
from pydantic import ValidationError

from app.config import Settings


def test_defaults_when_env_file_missing(tmp_path):
    s = Settings(_env_file=tmp_path / "missing.env")
    assert s.app_name == "CareerPilot AI"
    assert s.environment == "dev"


def test_reads_env_file_and_ignores_unknown_keys(tmp_path):
    env = tmp_path / ".env"
    env.write_text("APP_NAME=Test App\nANTHROPIC_API_KEY=secret\nDATABASE_URL=x\n")
    assert Settings(_env_file=env).app_name == "Test App"


def test_environment_variable_overrides(monkeypatch, tmp_path):
    monkeypatch.setenv("ENVIRONMENT", "prod")
    assert Settings(_env_file=tmp_path / "missing.env").environment == "prod"


def test_invalid_environment_rejected(monkeypatch, tmp_path):
    monkeypatch.setenv("ENVIRONMENT", "staging")
    with pytest.raises(ValidationError):
        Settings(_env_file=tmp_path / "missing.env")


def test_database_url_defaults(tmp_path):
    s = Settings(_env_file=tmp_path / "missing.env")
    assert s.database_url == "postgresql+psycopg://localhost:5432/careerpilot"
    assert s.test_database_url == "postgresql+psycopg://localhost:5432/careerpilot_test"
