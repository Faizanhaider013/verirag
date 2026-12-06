"""Text extraction for PDF, DOCX, and TXT uploads.

Returns a list of (page_number, text) pairs so chunks can carry a real
page number for citations. PDFs have real pages; DOCX/TXT have none, so
each paragraph is treated as its own pseudo-page.
"""

import io
from pathlib import Path


def extract_pages(data: bytes, filename: str) -> list[tuple[int, str]]:
    ext = Path(filename).suffix.lower()
    if ext == ".pdf":
        return _extract_pdf(data)
    if ext == ".docx":
        return _extract_docx(data)
    if ext == ".txt":
        return _extract_txt(data)
    raise ValueError(f"Unsupported file type: {ext or '(none)'}")


def _extract_pdf(data: bytes) -> list[tuple[int, str]]:
    from pypdf import PdfReader

    reader = PdfReader(io.BytesIO(data))
    pages = []
    for i, page in enumerate(reader.pages):
        text = (page.extract_text() or "").strip()
        if text:
            pages.append((i + 1, text))
    return pages


def _extract_docx(data: bytes) -> list[tuple[int, str]]:
    from docx import Document as DocxDocument

    doc = DocxDocument(io.BytesIO(data))
    pages = []
    for i, para in enumerate(doc.paragraphs):
        text = para.text.strip()
        if text:
            pages.append((i + 1, text))
    return pages


def _extract_txt(data: bytes) -> list[tuple[int, str]]:
    text = data.decode("utf-8", errors="ignore")
    paragraphs = [p.strip() for p in text.split("\n\n") if p.strip()]
    return [(i + 1, p) for i, p in enumerate(paragraphs)]
