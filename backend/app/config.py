from functools import lru_cache
from pathlib import Path
from typing import Literal

from pydantic_settings import BaseSettings, SettingsConfigDict

# .env lives at the repo root, one level above backend/
ENV_FILE = Path(__file__).resolve().parents[2] / ".env"


class Settings(BaseSettings):
    # extra="ignore": .env also holds keys for later phases (API key, DB URL)
    model_config = SettingsConfigDict(env_file=ENV_FILE, extra="ignore")

    app_name: str = "CareerPilot AI"
    environment: Literal["dev", "test", "prod"] = "dev"
    database_url: str = "postgresql+psycopg://localhost:5432/careerpilot"
    test_database_url: str = "postgresql+psycopg://localhost:5432/careerpilot_test"


@lru_cache
def get_settings() -> Settings:
    return Settings()
