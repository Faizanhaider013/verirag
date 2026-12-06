"""Pydantic models for the Ask AI endpoint."""

from typing import Optional

from pydantic import BaseModel


class RetrievedChunk(BaseModel):
    """A single chunk handed to the LLM as grounding context."""

    document_id: str
    document_name: str
    version: Optional[str] = None
    page: Optional[int] = None
    chunk_id: Optional[str] = None
    text: str
    verification: str = "unknown"  # "verified" | "modified" | "unknown"


class Source(BaseModel):
    """A source reference returned alongside an Ask AI answer.

    Built from retrieved chunk metadata, never parsed out of the LLM's
    free-form answer text — see routers/ask.py's citation validation step.
    `verification` comes from app.verification's real (non-blockchain)
    hash re-check, not from the frontend's simulated blockchain registry.
    """

    doc_id: str
    filename: str
    version: Optional[str] = None
    page: Optional[int] = None
    chunk_id: Optional[str] = None
    verification: str = "unknown"  # "verified" | "modified" | "unknown"
    excerpt: Optional[str] = None


class AskRequest(BaseModel):
    question: str


class AskResponse(BaseModel):
    status: str  # ok | invalid | blocked | out_of_scope | insufficient_evidence | error
    answer: str
    sources: list[Source] = []
    provider_used: Optional[str] = None
