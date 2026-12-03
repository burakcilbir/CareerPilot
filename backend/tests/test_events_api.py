def _app(client, company="Acme"):
    return client.post("/applications", json={"company": company, "position": "X"}).json()["id"]


def test_add_event_returns_201(client):
    app_id = _app(client)
    r = client.post(
        f"/applications/{app_id}/events",
        json={"type": "interview", "scheduled_at": "2026-12-10T10:00:00+03:00"},
    )
    assert r.status_code == 201
    assert r.json()["application_id"] == app_id and r.json()["type"] == "interview"


def test_add_event_to_missing_application_returns_404(client):
    r = client.post("/applications/999999/events", json={"type": "email"})
    assert r.status_code == 404 and r.json()["detail"] == "Application not found"


def test_event_time_without_timezone_rejected(client):
    r = client.post(
        f"/applications/{_app(client)}/events",
        json={"type": "interview", "scheduled_at": "2026-12-10T10:00:00"},
    )
    assert r.status_code == 422


def test_list_events_ordered_by_time_nulls_last(client):
    app_id = _app(client)
    client.post(f"/applications/{app_id}/events", json={"type": "email"})
    client.post(
        f"/applications/{app_id}/events",
        json={"type": "interview", "scheduled_at": "2026-12-12T10:00:00+03:00"},
    )
    client.post(
        f"/applications/{app_id}/events",
        json={"type": "follow_up", "scheduled_at": "2026-12-11T10:00:00+03:00"},
    )
    types = [e["type"] for e in client.get(f"/applications/{app_id}/events").json()]
    assert types == ["follow_up", "interview", "email"]


def test_delete_event_through_other_application_returns_404(client):
    a, b = _app(client, "A"), _app(client, "B")
    event_id = client.post(f"/applications/{b}/events", json={"type": "email"}).json()["id"]
    assert client.delete(f"/applications/{a}/events/{event_id}").status_code == 404
    assert len(client.get(f"/applications/{b}/events").json()) == 1


def test_deleting_application_removes_its_events(client):
    app_id = _app(client)
    client.post(f"/applications/{app_id}/events", json={"type": "email"})
    client.delete(f"/applications/{app_id}")
    r = client.get(f"/applications/{app_id}/events")
    assert r.status_code == 404 and r.json()["detail"] == "Application not found"
