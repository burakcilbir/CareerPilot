"""Validate an uploaded CV PDF and pull its text out with pypdf."""

from io import BytesIO

from pypdf import PdfReader
from pypdf.errors import PyPdfError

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
    except (PyPdfError, ValueError, KeyError, TypeError, OSError) as exc:
        raise InvalidPdf("PDF could not be read") from exc
    return "\n".join(pages).strip()


def has_enough_text(text: str) -> bool:
    return sum(not c.isspace() for c in text) >= MIN_TEXT_CHARS
