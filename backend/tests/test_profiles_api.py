LIST_FIELDS = [
    "target_titles",
    "keywords",
    "must_have_skills",
    "nice_to_have_skills",
    "languages",
    "locations",
]


def _software_id(client) -> int:
    return client.get("/profiles").json()[0]["id"]


def test_lists_four_seeded_profiles(client):
    response = client.get("/profiles")
    assert response.status_code == 200
    profiles = response.json()
    assert [p["name"] for p in profiles] == ["Software", "AI/Data", "QA", "E-commerce"]
    for profile in profiles:
        assert all(profile[field] == [] for field in LIST_FIELDS)
        assert profile["remote_ok"] is True
        assert profile["seniority"] is None


def test_patch_updates_lists_and_scalars(client):
    pid = _software_id(client)
    body = {"target_titles": ["Junior Backend"], "seniority": "junior", "remote_ok": False}
    response = client.patch(f"/profiles/{pid}", json=body)
    assert response.status_code == 200
    for result in (response.json(), client.get("/profiles").json()[0]):
        assert result["target_titles"] == ["Junior Backend"]
        assert result["seniority"] == "junior"
        assert result["remote_ok"] is False


def test_patch_normalizes_list_items(client):
    pid = _software_id(client)
    response = client.patch(
        f"/profiles/{pid}", json={"keywords": ["  Python ", "", "Python", "SQL"]}
    )
    assert response.json()["keywords"] == ["Python", "SQL"]


def test_patch_ignores_name(client):
    pid = _software_id(client)
    response = client.patch(f"/profiles/{pid}", json={"name": "Hacked", "keywords": ["x"]})
    assert response.status_code == 200
    assert response.json()["name"] == "Software"


def test_patch_rejects_null_list(client):
    pid = _software_id(client)
    assert client.patch(f"/profiles/{pid}", json={"keywords": None}).status_code == 422


def test_patch_unknown_profile_404(client):
    assert client.patch("/profiles/999999", json={"keywords": []}).status_code == 404
