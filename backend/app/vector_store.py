"""Embedded vector search over the chunks table.

Not a separate database — it queries the same SQLite store the Documents
upload pipeline writes to, so every indexed document (seed samples and
user uploads alike) is searchable through one path. Embeddings are small
enough at prototype scale to score in-process with numpy rather than
standing up a dedicated vector-DB server.
"""

import json
import re

import numpy as np

from app.db import get_connection

_STOPWORDS = {
    "a", "an", "the", "is", "are", "was", "were", "be", "been", "of", "to",
    "in", "on", "for", "and", "or", "what", "which", "who", "how", "do",
    "does", "did", "i", "my", "me", "with", "as", "that", "this", "it",
}


def _cosine(a: np.ndarray, b: np.ndarray) -> float:
    denom = float(np.linalg.norm(a) * np.linalg.norm(b))
    return float(np.dot(a, b) / denom) if denom else 0.0


class ScoredChunk:
    def __init__(self, score: float, document_id: str, document_name: str,
                 version: str, page: int | None, chunk_id: str, text: str):
        self.score = score
        self.document_id = document_id
        self.document_name = document_name
        self.version = version
        self.page = page
        self.chunk_id = chunk_id
        self.text = text


def search(query_embedding: list[float], top_k: int = 4) -> list[ScoredChunk]:
    conn = get_connection()
    rows = conn.execute(
        """
        SELECT c.document_id, c.chunk_id, c.page, c.text, c.embedding,
               d.name AS document_name, d.version
        FROM chunks c
        JOIN documents d ON d.id = c.document_id
        WHERE d.status = 'indexed'
        """
    ).fetchall()

    q = np.array(query_embedding)
    scored = [
        ScoredChunk(
            score=_cosine(q, np.array(json.loads(row["embedding"]))),
            document_id=row["document_id"],
            document_name=row["document_name"],
            version=row["version"],
            page=row["page"],
            chunk_id=row["chunk_id"],
            text=row["text"],
        )
        for row in rows
    ]
    scored.sort(key=lambda c: c.score, reverse=True)
    return scored[:top_k]


def keyword_search(question: str, top_k: int = 4) -> list[ScoredChunk]:
    """Literal keyword-overlap search, used as a hybrid fallback when a
    semantic search misses (see retrieval.py). Score is the fraction of
    significant query words found verbatim in the chunk text."""
    words = [w for w in re.findall(r"[a-z0-9]+", question.lower()) if w not in _STOPWORDS]
    if not words:
        return []

    conn = get_connection()
    rows = conn.execute(
        """
        SELECT c.document_id, c.chunk_id, c.page, c.text,
               d.name AS document_name, d.version
        FROM chunks c
        JOIN documents d ON d.id = c.document_id
        WHERE d.status = 'indexed'
        """
    ).fetchall()

    scored = []
    for row in rows:
        haystack = row["text"].lower()
        hits = sum(1 for w in words if w in haystack)
        if hits == 0:
            continue
        scored.append(
            ScoredChunk(
                score=hits / len(words),
                document_id=row["document_id"],
                document_name=row["document_name"],
                version=row["version"],
                page=row["page"],
                chunk_id=row["chunk_id"],
                text=row["text"],
            )
        )
    scored.sort(key=lambda c: c.score, reverse=True)
    return scored[:top_k]
