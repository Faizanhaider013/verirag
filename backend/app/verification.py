"""Document integrity verification — owned entirely by this module.

There is no deployed smart contract in this repo (contracts/ is empty) —
blockchain registration is simulated client-side in the frontend only, so
the backend has no on-chain record to compare against. What the backend
*does* have, genuinely, is the SHA-256 of the bytes it ingested
(app.ingestion stores it as documents.content_hash at upload time) and the
file it wrote to disk (documents.file_path).

This module re-hashes that on-disk file on demand and compares it to the
recorded content_hash. That is a real integrity check — it will correctly
flag a document as "modified" if the stored file is tampered with after
ingestion — it's just not blockchain-backed. Ask AI (retrieval.py) imports
this to decide which chunks are safe to use as evidence; it does not
duplicate the hashing logic itself.
"""

import hashlib
from pathlib import Path

from app.db import get_connection

VerificationStatus = str  # "verified" | "modified" | "unknown"


def verify_document(document_id: str) -> VerificationStatus:
    conn = get_connection()
    row = conn.execute(
        "SELECT content_hash, file_path FROM documents WHERE id = ?",
        (document_id,),
    ).fetchone()
    if not row:
        return "unknown"

    file_path = Path(row["file_path"])
    if not file_path.exists():
        return "unknown"

    current_hash = hashlib.sha256(file_path.read_bytes()).hexdigest()
    return "verified" if current_hash == row["content_hash"] else "modified"


def verify_documents(document_ids: list[str]) -> dict[str, VerificationStatus]:
    return {doc_id: verify_document(doc_id) for doc_id in set(document_ids)}


def list_modified_documents() -> list[dict]:
    """Every indexed document currently failing its integrity check."""
    conn = get_connection()
    rows = conn.execute(
        "SELECT id, name, category, version FROM documents WHERE status = 'indexed'"
    ).fetchall()
    modified = []
    for row in rows:
        if verify_document(row["id"]) == "modified":
            modified.append(dict(row))
    return modified
