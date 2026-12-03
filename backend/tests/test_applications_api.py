def test_create_application_returns_201_with_defaults(client):
    r = client.post("/applications", json={"company": "Acme", "position": "Backend Intern"})
    assert r.status_code == 201
    body = r.json()
    assert body["status"] == "draft" and body["id"] > 0 and body["applied_at"] is None


def test_create_rejects_blank_company(client):
    r = client.post("/applications", json={"company": "   ", "position": "QA"})
    assert r.status_code == 422


def test_create_rejects_unknown_status(client):
    r = client.post("/applications", json={"company": "A", "position": "B", "status": "ghosted"})
    assert r.status_code == 422


def test_list_filters_by_status(client):
    client.post("/applications", json={"company": "A", "position": "X", "status": "applied"})
    client.post("/applications", json={"company": "B", "position": "Y"})
    r = client.get("/applications", params={"status": "applied"})
    assert [a["company"] for a in r.json()] == ["A"]


def test_get_missing_application_returns_404(client):
    assert client.get("/applications/999999").status_code == 404


def test_patch_updates_only_sent_fields(client):
    created = client.post(
        "/applications", json={"company": "A", "position": "X", "notes": "n"}
    ).json()
    r = client.patch(f"/applications/{created['id']}", json={"status": "interview"})
    assert r.status_code == 200
    assert r.json()["status"] == "interview" and r.json()["notes"] == "n"


def test_patch_rejects_null_for_required_field(client):
    created = client.post("/applications", json={"company": "A", "position": "X"}).json()
    assert client.patch(f"/applications/{created['id']}", json={"company": None}).status_code == 422


def test_delete_application_returns_204_then_404(client):
    created = client.post("/applications", json={"company": "A", "position": "X"}).json()
    assert client.delete(f"/applications/{created['id']}").status_code == 204
    assert client.get(f"/applications/{created['id']}").status_code == 404


def test_patch_rejects_blank_company(client):
    created = client.post("/applications", json={"company": "A", "position": "X"}).json()
    assert client.patch(f"/applications/{created['id']}", json={"company": "  "}).status_code == 422


def test_out_of_range_id_returns_422_not_500(client):
    assert client.get("/applications/99999999999").status_code == 422
    assert client.delete("/applications/1/events/99999999999").status_code == 422
