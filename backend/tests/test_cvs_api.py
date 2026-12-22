import pytest

from tests.pdf_factory import SAMPLE_TEXT, make_pdf


def upload(client, filename="cv.pdf", data=None, title=None):
    files = {
        "file": (filename, data if data is not None else make_pdf(SAMPLE_TEXT), "application/pdf")
    }
    form = {"title": title} if title is not None else None
    return client.post("/cvs", files=files, data=form)


def test_upload_returns_text_and_first_is_master(client):
    response = upload(client)
    assert response.status_code == 201
    cv = response.json()
    assert "Sample Candidate" in cv["raw_text"]
    assert cv["is_master"] is True
    assert cv["text_extracted"] is True
    assert cv["title"] == "cv"
    assert cv["filename"] == "cv.pdf"


def test_second_upload_is_not_master(client):
    upload(client)
    assert upload(client, title="English CV").json()["is_master"] is False


def test_upload_short_text_flags_not_extracted(client):
    response = upload(client, data=make_pdf("short"))
    assert response.status_code == 201
    assert response.json()["text_extracted"] is False


def test_upload_rejects_non_pdf(client):
    response = upload(client, filename="fake.pdf", data=b"hello")
    assert response.status_code == 422
    assert "PDF" in response.json()["detail"]


def test_upload_rejects_corrupt_pdf(client):
    response = upload(client, data=b"%PDF-1.4 garbage")
    assert response.status_code == 422
    assert "PDF" in response.json()["detail"]


def test_upload_blank_title_falls_back_to_filename(client):
    assert upload(client, filename="My CV.pdf", title="   ").json()["title"] == "My CV"


def test_list_has_no_raw_text(client):
    upload(client)
    items = client.get("/cvs").json()
    assert len(items) == 1
    assert "raw_text" not in items[0]
    assert items[0]["text_extracted"] is True


def test_patch_text_and_title(client):
    cv_id = upload(client).json()["id"]
    response = client.patch(f"/cvs/{cv_id}", json={"title": "Main", "raw_text": "Corrected"})
    assert response.status_code == 200
    fetched = client.get(f"/cvs/{cv_id}").json()
    assert (fetched["title"], fetched["raw_text"]) == ("Main", "Corrected")


def test_patch_title_empty_422(client):
    cv_id = upload(client).json()["id"]
    assert client.patch(f"/cvs/{cv_id}", json={"title": "  "}).status_code == 422


def test_switch_master(client):
    a = upload(client).json()["id"]
    b = upload(client).json()["id"]
    assert client.patch(f"/cvs/{b}", json={"is_master": True}).json()["is_master"] is True
    assert client.get(f"/cvs/{a}").json()["is_master"] is False
    assert client.get(f"/cvs/{b}").json()["is_master"] is True


def test_unset_master_allowed(client):
    cv_id = upload(client).json()["id"]
    assert client.patch(f"/cvs/{cv_id}", json={"is_master": False}).json()["is_master"] is False


def test_delete_master_promotes_nothing(client):
    a = upload(client).json()["id"]
    b = upload(client).json()["id"]
    assert client.delete(f"/cvs/{a}").status_code == 204
    assert client.get(f"/cvs/{b}").json()["is_master"] is False


def test_download_returns_same_bytes_with_turkish_name(client):
    pdf = make_pdf(SAMPLE_TEXT)
    cv_id = upload(client, filename="Özgeçmiş Örnek.pdf", data=pdf).json()["id"]
    response = client.get(f"/cvs/{cv_id}/file")
    assert response.status_code == 200
    assert response.content == pdf
    assert response.headers["content-type"] == "application/pdf"
    assert (
        "filename*=UTF-8''%C3%96zge%C3%A7mi%C5%9F%20%C3%96rnek.pdf"
        in response.headers["content-disposition"]
    )
    assert client.get(f"/cvs/{cv_id}").json()["filename"] == "Özgeçmiş Örnek.pdf"


@pytest.mark.parametrize(
    "method,suffix", [("get", ""), ("patch", ""), ("delete", ""), ("get", "/file")]
)
def test_unknown_cv_404(client, method, suffix):
    kwargs = {"json": {"title": "x"}} if method == "patch" else {}
    assert getattr(client, method)(f"/cvs/999999{suffix}", **kwargs).status_code == 404


def test_upload_pdf_with_nul_in_text(client):
    response = upload(client, data=make_pdf(SAMPLE_TEXT + "\nabc\x00def"))
    assert response.status_code == 201
    assert "abcdef" in response.json()["raw_text"]


def test_patch_strips_nul(client):
    cv_id = upload(client).json()["id"]
    response = client.patch(f"/cvs/{cv_id}", json={"title": "A\u0000B", "raw_text": "a\u0000b"})
    assert response.status_code == 200
    assert (response.json()["title"], response.json()["raw_text"]) == ("AB", "ab")
