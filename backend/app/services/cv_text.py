"""Validate an uploaded CV PDF and pull its text out with pypdf."""

from io import BytesIO

from pypdf import PdfReader

MAX_BYTES = 5 * 1024 * 1024
# Fewer readable characters than this usually means a scanned or designer-made PDF.
MIN_TEXT_CHARS = 200


class InvalidPdf(ValueError):
    """The upload is not a PDF we can read; the message is safe to show the user."""


def extract_text(data: bytes) -> str:
    if len(data) > MAX_BYTES:
        raise InvalidPdf("PDF is larger than 5 MB")
    if not data.startswith(b"%PDF-"):
        raise InvalidPdf("File is not a PDF")
    try:
        reader = PdfReader(BytesIO(data))
        if reader.is_encrypted:
            raise InvalidPdf("PDF is password-protected")
        pages = [page.extract_text() or "" for page in reader.pages]
    except InvalidPdf:
        raise
    except Exception as exc:  # pypdf raises many types on malformed files; never a 500
        raise InvalidPdf("PDF could not be read") from exc
    # Postgres text columns reject NUL; pypdf emits it for fonts without a Unicode map.
    return "\n".join(pages).replace("\x00", "").strip()


def has_enough_text(text: str) -> bool:
    return sum(not c.isspace() for c in text) >= MIN_TEXT_CHARS
