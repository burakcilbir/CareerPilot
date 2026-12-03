import pytest


@pytest.fixture(autouse=True)
def isolate_settings_env(monkeypatch):
    # Shell variables would override defaults and .env values in Settings tests.
    # Note: app.main still reads the real .env at import; a broken .env fails loudly on purpose.
    monkeypatch.delenv("APP_NAME", raising=False)
    monkeypatch.delenv("ENVIRONMENT", raising=False)
