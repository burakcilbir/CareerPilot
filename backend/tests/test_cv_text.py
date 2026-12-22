import pytest

from app.services.cv_text import MAX_BYTES, InvalidPdf, extract_text, has_enough_text
from tests.pdf_factory import SAMPLE_TEXT, make_pdf


def test_extracts_text_from_generated_pdf():
    text = extract_text(make_pdf("A" * 250))
    assert "A" * 250 in text
    assert has_enough_text(text)


def test_sample_text_counts_as_enough():
    assert has_enough_text(extract_text(make_pdf(SAMPLE_TEXT)))


def test_short_text_is_not_enough():
    assert not has_enough_text(extract_text(make_pdf("short")))


def test_rejects_non_pdf():
    with pytest.raises(InvalidPdf, match="not a PDF"):
        extract_text(b"hello")


def test_rejects_corrupt_pdf():
    with pytest.raises(InvalidPdf, match="could not be read"):
        extract_text(b"%PDF-1.4 garbage")


def test_rejects_oversized_file():
    with pytest.raises(InvalidPdf, match="5 MB"):
        extract_text(b"%PDF-" + b"0" * MAX_BYTES)


def test_tolerates_trailing_comment_padding():
    # The Docker smoke test pads a PDF past nginx's default 1 MB limit this way.
    padded = make_pdf(SAMPLE_TEXT) + b"%" + b"x" * 1_200_000 + b"\n"
    assert "Sample Candidate" in extract_text(padded)


def test_strips_nul_characters():
    # Postgres text columns reject NUL; pypdf can emit it for fonts without a Unicode map.
    text = extract_text(make_pdf("abc\x00def"))
    assert "\x00" not in text
    assert "abcdef" in text


def test_unexpected_pypdf_error_is_invalid_pdf(monkeypatch):
    def broken_reader(*args, **kwargs):
        raise AttributeError("'NoneType' object has no attribute 'get_object'")

    monkeypatch.setattr("app.services.cv_text.PdfReader", broken_reader)
    with pytest.raises(InvalidPdf, match="could not be read"):
        extract_text(make_pdf(SAMPLE_TEXT))
