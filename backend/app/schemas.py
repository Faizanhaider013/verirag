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


class Citation(BaseModel):
    """A source reference returned alongside an Ask AI answer.

    Does not include on-chain hash/verification status — that requires the
    blockchain verification step (web3.py + smart contract), which is not
    implemented yet.
    """

    documentId: str
    documentName: str
    version: Optional[str] = None
    page: Optional[int] = None
    chunkId: Optional[str] = None
    excerpt: Optional[str] = None


class AskRequest(BaseModel):
    question: str


class AskResponse(BaseModel):
    answer: str
    citations: list[Citation] = []
