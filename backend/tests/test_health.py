from fastapi.testclient import TestClient

from app.main import app

client = TestClient(app)


def test_health_returns_ok():
    response = client.get("/health")
    assert response.status_code == 200
    assert response.json()["status"] == "ok"


def test_health_exposes_only_safe_fields():
    assert set(client.get("/health").json()) == {"status", "app", "environment"}
