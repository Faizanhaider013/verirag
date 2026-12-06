"""Orchestrates document ingestion: extract -> chunk -> embed -> store.

Called from the upload endpoint, from startup seeding of the sample
documents, and from re-indexing. Idempotent: re-ingesting identical bytes
for a document that's already indexed is a no-op.
"""

import hashlib
import json
from datetime import datetime, timezone
from pathlib import Path

from app.chunking import chunk_text
from app.db import STORAGE_DIR, get_connection
from app.embeddings import embed_documents
from app.extraction import extract_pages

MAX_CHARS = 900
OVERLAP = 150


def ingest_document(
    document_id: str,
    name: str,
    category: str,
    version: str,
    data: bytes,
    original_filename: str,
) -> dict:
    conn = get_connection()
    content_hash = hashlib.sha256(data).hexdigest()

    existing = conn.execute(
        "SELECT content_hash, status, chunk_count FROM documents WHERE id = ?",
        (document_id,),
    ).fetchone()
    if existing and existing["content_hash"] == content_hash and existing["status"] == "indexed":
        return {"status": "indexed", "chunkCount": existing["chunk_count"], "skipped": True}

    file_path = STORAGE_DIR / f"{document_id}{Path(original_filename).suffix.lower()}"
    file_path.write_bytes(data)

    conn.execute(
        """
        INSERT INTO documents
            (id, name, category, version, content_hash, original_filename,
             file_path, status, error, chunk_count, uploaded_at)
        VALUES (?, ?, ?, ?, ?, ?, ?, 'processing', NULL, 0, ?)
        ON CONFLICT(id) DO UPDATE SET
            name=excluded.name, category=excluded.category, version=excluded.version,
            content_hash=excluded.content_hash, original_filename=excluded.original_filename,
            file_path=excluded.file_path, status='processing', error=NULL,
            uploaded_at=excluded.uploaded_at
        """,
        (
            document_id, name, category, version, content_hash,
            original_filename, str(file_path),
            datetime.now(timezone.utc).isoformat(),
        ),
    )
    conn.execute("DELETE FROM chunks WHERE document_id = ?", (document_id,))
    conn.commit()

    try:
        pages = extract_pages(data, original_filename)
        pieces: list[tuple[int, str]] = []
        for page_num, page_text in pages:
            for piece in chunk_text(page_text, MAX_CHARS, OVERLAP):
                pieces.append((page_num, piece))

        if not pieces:
            raise ValueError("No extractable text found in document")

        embeddings = embed_documents([text for _, text in pieces])

        for idx, ((page_num, text), embedding) in enumerate(zip(pieces, embeddings), start=1):
            conn.execute(
                "INSERT INTO chunks (document_id, chunk_id, page, text, embedding) "
                "VALUES (?, ?, ?, ?, ?)",
                (document_id, f"C{idx:03d}", page_num, text, json.dumps(embedding)),
            )

        conn.execute(
            "UPDATE documents SET status = 'indexed', chunk_count = ? WHERE id = ?",
            (len(pieces), document_id),
        )
        conn.commit()
        return {"status": "indexed", "chunkCount": len(pieces), "skipped": False}
    except Exception as exc:
        conn.execute(
            "UPDATE documents SET status = 'failed', error = ? WHERE id = ?",
            (str(exc), document_id),
        )
        conn.commit()
        return {"status": "failed", "error": str(exc), "skipped": False}


def reindex_document(document_id: str) -> dict:
    conn = get_connection()
    row = conn.execute(
        "SELECT name, category, version, file_path, original_filename FROM documents WHERE id = ?",
        (document_id,),
    ).fetchone()
    if not row:
        raise ValueError(f"Unknown document: {document_id}")
    data = Path(row["file_path"]).read_bytes()
    return ingest_document(
        document_id, row["name"], row["category"], row["version"],
        data, row["original_filename"],
    )


def delete_document(document_id: str) -> bool:
    conn = get_connection()
    conn.execute("DELETE FROM chunks WHERE document_id = ?", (document_id,))
    cur = conn.execute("DELETE FROM documents WHERE id = ?", (document_id,))
    conn.commit()
    return cur.rowcount > 0
