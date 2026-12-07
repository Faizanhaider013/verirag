"""Document retrieval for the Ask AI endpoint.

Embeds the question and does a cosine-similarity search over every
indexed document's chunks (app/vector_store.py) — the same store the
Documents upload pipeline (app/ingestion.py) writes to. No document is
special-cased: whatever is indexed is searchable, across the whole
collection (never a single hardcoded document or "latest upload only").

Verification (app/verification.py) is deliberately NOT a prerequisite for
retrieval — a document is searchable as soon as it's indexed, regardless
of its integrity status. It only gates whether a chunk is allowed to reach
the LLM as *evidence* (see EXCLUDE_MODIFIED_SOURCES).
"""

from app.config import EXCLUDE_MODIFIED_SOURCES, RELEVANCE_THRESHOLD, TOP_K
from app.embeddings import embed_query
from app.schemas import RetrievedChunk
from app.verification import verify_documents
from app.vector_store import keyword_search, search


def retrieve_context(
    question: str, top_k: int = TOP_K
) -> tuple[list[RetrievedChunk], list[str], float]:
    """Returns (usable_chunks, excluded_modified_document_ids, best_score)."""
    query_embedding = embed_query(question)
    candidates = search(query_embedding, top_k=top_k * 3)
    best_score = candidates[0].score if candidates else 0.0

    relevant = [c for c in candidates if c.score >= RELEVANCE_THRESHOLD]

    # Hybrid fallback: pure semantic search can miss short, keyword-heavy
    # questions (e.g. an exact policy name) that don't embed closely. If
    # nothing cleared the threshold, try a literal keyword match as a
    # second pass before giving up.
    if not relevant:
        kw_hits = keyword_search(question, top_k=top_k)
        relevant = kw_hits
        if kw_hits:
            best_score = max(best_score, RELEVANCE_THRESHOLD)

    relevant = relevant[: top_k * 2]

    verification = verify_documents([c.document_id for c in relevant])
    excluded_ids: list[str] = []
    usable = []
    for c in relevant:
        status = verification.get(c.document_id, "unknown")
        if EXCLUDE_MODIFIED_SOURCES and status == "modified":
            if c.document_id not in excluded_ids:
                excluded_ids.append(c.document_id)
            continue
        usable.append(c)

    usable = usable[:top_k]

    return (
        [
            RetrievedChunk(
                document_id=c.document_id,
                document_name=c.document_name,
                version=c.version,
                page=c.page,
                chunk_id=c.chunk_id,
                text=c.text,
                verification=verification.get(c.document_id, "unknown"),
            )
            for c in usable
        ],
        excluded_ids,
        best_score,
    )
