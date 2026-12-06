"""Document retrieval for the Ask AI endpoint.

Embeds the question and does a cosine-similarity search over every
indexed document's chunks (app/vector_store.py) — the same store the
Documents upload pipeline (app/ingestion.py) writes to. No document is
special-cased: whatever is indexed is searchable.
"""

from app.embeddings import embed_query
from app.schemas import RetrievedChunk
from app.vector_store import search

RELEVANCE_THRESHOLD = 0.65


def retrieve_context(question: str, top_k: int = 4) -> list[RetrievedChunk]:
    query_embedding = embed_query(question)
    candidates = search(query_embedding, top_k=top_k * 3)
    relevant = [c for c in candidates if c.score >= RELEVANCE_THRESHOLD][:top_k]

    return [
        RetrievedChunk(
            document_id=c.document_id,
            document_name=c.document_name,
            version=c.version,
            page=c.page,
            chunk_id=c.chunk_id,
            text=c.text,
        )
        for c in relevant
    ]
