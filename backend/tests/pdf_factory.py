"""Build small text PDFs for tests, so no real CV is ever needed.

Stdlib only: scripts/docker-smoke.sh runs this with the host's python3.
Usage as a script: python3 pdf_factory.py OUT.pdf
"""

import sys

SAMPLE_TEXT = "\n".join(
    [
        "Sample Candidate - Fictional CV for automated tests",
        "Education: BSc Software Engineering, Example University",
        "Skills: Python, FastAPI, SQL, PostgreSQL, React, TypeScript, Docker",
        "Projects: Job application tracker with a REST API and a web interface",
        "Languages: English (intermediate), Turkish (native)",
    ]
)


def _escape(line: str) -> str:
    return line.replace("\\", "\\\\").replace("(", "\\(").replace(")", "\\)")


def make_pdf(text: str) -> bytes:
    """One A4 page, Helvetica 11pt, one text line per input line (ASCII only)."""
    ops = ["BT", "/F1 11 Tf", "14 TL", "50 800 Td"]
    for line in text.split("\n"):
        ops.append(f"({_escape(line)}) Tj T*")
    ops.append("ET")
    stream = "\n".join(ops).encode("ascii")

    objects = [
        b"<< /Type /Catalog /Pages 2 0 R >>",
        b"<< /Type /Pages /Kids [3 0 R] /Count 1 >>",
        b"<< /Type /Page /Parent 2 0 R /MediaBox [0 0 595 842] "
        b"/Resources << /Font << /F1 4 0 R >> >> /Contents 5 0 R >>",
        b"<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>",
        b"<< /Length %d >>\nstream\n" % len(stream) + stream + b"\nendstream",
    ]
    out = bytearray(b"%PDF-1.4\n")
    offsets = []
    for number, body in enumerate(objects, start=1):
        offsets.append(len(out))
        out += b"%d 0 obj\n" % number + body + b"\nendobj\n"
    xref_at = len(out)
    out += b"xref\n0 %d\n0000000000 65535 f \n" % (len(objects) + 1)
    for offset in offsets:
        out += b"%010d 00000 n \n" % offset
    out += b"trailer\n<< /Size %d /Root 1 0 R >>\nstartxref\n%d\n%%%%EOF\n" % (
        len(objects) + 1,
        xref_at,
    )
    return bytes(out)


if __name__ == "__main__":
    with open(sys.argv[1], "wb") as f:
        f.write(make_pdf(SAMPLE_TEXT))
