"""Text extraction for PDF, DOCX, TXT, and MD uploads.

Returns a list of (page_number, text) pairs so chunks can carry a real
page number for citations. PDFs have real pages; DOCX/TXT/MD have none, so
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
    if ext in (".txt", ".md", ".markdown"):
        return _extract_txt(data)
    raise ValueError(f"Unsupported file type: {ext or '(none)'}")


def _extract_pdf(data: bytes) -> list[tuple[int, str]]:
    # pdfplumber (vs. plain pypdf) also extracts table cell text, which
    # matters for policy/finance documents that put real content in tables.
    import pdfplumber

    pages: list[tuple[int, str]] = []
    with pdfplumber.open(io.BytesIO(data)) as pdf:
        for i, page in enumerate(pdf.pages):
            parts: list[str] = []
            text = (page.extract_text() or "").strip()
            if text:
                parts.append(text)
            for table in page.extract_tables() or []:
                for row in table:
                    cells = [str(c).strip() for c in row if c and str(c).strip()]
                    if cells:
                        parts.append(" | ".join(cells))
            page_text = "\n".join(parts).strip()
            if page_text:
                pages.append((i + 1, page_text))

    if not pages:
        raise ValueError(
            "No readable text found; this looks like a scanned document "
            "(image-only PDF with no extractable text layer)."
        )
    return pages


def _extract_docx(data: bytes) -> list[tuple[int, str]]:
    from docx import Document as DocxDocument

    doc = DocxDocument(io.BytesIO(data))
    pages = []
    for i, para in enumerate(doc.paragraphs):
        text = para.text.strip()
        if text:
            pages.append((i + 1, text))
    # DOCX tables are common for policy matrices; include their cell text too.
    for table in doc.tables:
        for row in table.rows:
            cells = [c.text.strip() for c in row.cells if c.text.strip()]
            if cells:
                pages.append((len(pages) + 1, " | ".join(cells)))

    if not pages:
        raise ValueError("No readable text found in this document.")
    return pages


def _extract_txt(data: bytes) -> list[tuple[int, str]]:
    text = data.decode("utf-8", errors="ignore")
    paragraphs = [p.strip() for p in text.split("\n\n") if p.strip()]
    if not paragraphs:
        raise ValueError("No readable text found in this document.")
    return [(i + 1, p) for i, p in enumerate(paragraphs)]
