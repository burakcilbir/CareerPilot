from fastapi.testclient import TestClient

from app.config import Settings, get_settings
from app.main import app

client = TestClient(app)


def test_health_returns_ok():
    response = client.get("/health")
    assert response.status_code == 200
    assert response.json()["status"] == "ok"


def test_health_exposes_only_safe_fields():
    assert set(client.get("/health").json()) == {"status", "app", "environment"}


def test_health_uses_injected_settings():
    app.dependency_overrides[get_settings] = lambda: Settings(app_name="X", environment="test")
    try:
        assert client.get("/health").json() == {"status": "ok", "app": "X", "environment": "test"}
    finally:
        app.dependency_overrides.clear()
