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
from app.config import MAX_UPLOAD_SIZE_BYTES
from app.db import STORAGE_DIR, get_connection
from app.embeddings import embed_documents
from app.extraction import extract_pages

MAX_TOKENS = 500
OVERLAP = 50


def ingest_document(
    document_id: str,
    name: str,
    category: str,
    version: str,
    data: bytes,
    original_filename: str,
    description: str = "",
    uploaded_by: str = "",
) -> dict:
    conn = get_connection()

    if not data:
        return {"status": "failed", "error": "The uploaded file is empty.", "skipped": False}
    if len(data) > MAX_UPLOAD_SIZE_BYTES:
        mb = len(data) / (1024 * 1024)
        limit_mb = MAX_UPLOAD_SIZE_BYTES / (1024 * 1024)
        return {
            "status": "failed",
            "error": f"File is {mb:.1f} MB, which exceeds the {limit_mb:.0f} MB limit.",
            "skipped": False,
        }

    content_hash = hashlib.sha256(data).hexdigest()

    existing = conn.execute(
        "SELECT content_hash, status, chunk_count FROM documents WHERE id = ?",
        (document_id,),
    ).fetchone()
    if existing and existing["content_hash"] == content_hash and existing["status"] == "indexed":
        return {"status": "indexed", "chunkCount": existing["chunk_count"], "skipped": True}

    # Same file content already registered under a DIFFERENT document id —
    # this is the common case when a user re-uploads the same file through
    # Register without realizing it's already there. Reject with a clear
    # pointer to the existing record rather than silently creating a
    # second, duplicate entry.
    duplicate = conn.execute(
        "SELECT id, name FROM documents WHERE content_hash = ? AND status = 'indexed' AND id != ?",
        (content_hash, document_id),
    ).fetchone()
    if duplicate:
        return {
            "status": "duplicate",
            "existingDocumentId": duplicate["id"],
            "existingName": duplicate["name"],
            "error": f"This exact file is already registered as {duplicate['name']} ({duplicate['id']}).",
        }

    file_path = STORAGE_DIR / f"{document_id}{Path(original_filename).suffix.lower()}"
    file_path.write_bytes(data)

    conn.execute(
        """
        INSERT INTO documents
            (id, name, category, version, content_hash, original_filename,
             file_path, status, error, chunk_count, uploaded_at, description,
             uploaded_by, size_bytes)
        VALUES (?, ?, ?, ?, ?, ?, ?, 'processing', NULL, 0, ?, ?, ?, ?)
        ON CONFLICT(id) DO UPDATE SET
            name=excluded.name, category=excluded.category, version=excluded.version,
            content_hash=excluded.content_hash, original_filename=excluded.original_filename,
            file_path=excluded.file_path, status='processing', error=NULL,
            uploaded_at=excluded.uploaded_at, description=excluded.description,
            uploaded_by=excluded.uploaded_by, size_bytes=excluded.size_bytes
        """,
        (
            document_id, name, category, version, content_hash,
            original_filename, str(file_path),
            datetime.now(timezone.utc).isoformat(), description, uploaded_by, len(data),
        ),
    )
    conn.execute("DELETE FROM chunks WHERE document_id = ?", (document_id,))
    conn.commit()

    try:
        pages = extract_pages(data, original_filename)
        pieces: list[tuple[int, str]] = []
        for page_num, page_text in pages:
            for piece in chunk_text(page_text, MAX_TOKENS, OVERLAP):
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
        conn.execute(
            "INSERT INTO document_versions (document_id, version, content_hash, size_bytes, uploaded_at) "
            "VALUES (?, ?, ?, ?, ?)",
            (document_id, version, content_hash, len(data), datetime.now(timezone.utc).isoformat()),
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
        "SELECT name, category, version, file_path, original_filename, description, uploaded_by "
        "FROM documents WHERE id = ?",
        (document_id,),
    ).fetchone()
    if not row:
        raise ValueError(f"Unknown document: {document_id}")
    data = Path(row["file_path"]).read_bytes()
    return ingest_document(
        document_id, row["name"], row["category"], row["version"],
        data, row["original_filename"], row["description"], row["uploaded_by"],
    )


def delete_document(document_id: str) -> bool:
    conn = get_connection()
    row = conn.execute(
        "SELECT file_path FROM documents WHERE id = ?", (document_id,)
    ).fetchone()
    conn.execute("DELETE FROM chunks WHERE document_id = ?", (document_id,))
    conn.execute("DELETE FROM document_versions WHERE document_id = ?", (document_id,))
    cur = conn.execute("DELETE FROM documents WHERE id = ?", (document_id,))
    conn.commit()
    if row:
        Path(row["file_path"]).unlink(missing_ok=True)
    return cur.rowcount > 0


def get_version_history(document_id: str) -> list[dict]:
    conn = get_connection()
    rows = conn.execute(
        "SELECT version, content_hash, size_bytes, uploaded_at FROM document_versions "
        "WHERE document_id = ? ORDER BY id ASC",
        (document_id,),
    ).fetchall()
    return [dict(row) for row in rows]
