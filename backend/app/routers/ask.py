import re

from fastapi import APIRouter

from app.llm_client import generate_answer
from app.retrieval import retrieve_context
from app.schemas import AskRequest, AskResponse, Citation

router = APIRouter()

# Matches the two citation forms the system prompt requires:
#   inline  "[Source: Name.pdf, Page: 5, Chunk: C004]"
#   sources "- Document: Name.pdf\n- Page: 5\n- Chunk: C004"
_CITATION_PATTERNS = [
    re.compile(r"Source:\s*([^,\]]+?),\s*Page:\s*\d+,\s*Chunk:\s*(C\d+)\]"),
    re.compile(r"Document:\s*([^,\n]+)[\s\S]{0,200}?Chunk:\s*(C\d+)"),
]


def _cited_pairs(answer: str) -> set[tuple[str, str]]:
    pairs = set()
    for pattern in _CITATION_PATTERNS:
        for match in pattern.finditer(answer):
            pairs.add((match.group(1).strip(), match.group(2)))
    return pairs


@router.post("/query", response_model=AskResponse)
def ask(request: AskRequest) -> AskResponse:
    chunks = retrieve_context(request.question)
    answer = generate_answer(request.question, chunks)

    # A chunk clearing the retrieval threshold doesn't mean the model
    # actually used it — only surface citations for (document, chunk)
    # pairs the answer text genuinely references, so the citation list
    # stays honest about what the answer is grounded in.
    cited_pairs = _cited_pairs(answer)
    used_chunks = [c for c in chunks if (c.document_name, c.chunk_id) in cited_pairs]
    citations = [
        Citation(
            documentId=c.document_id,
            documentName=c.document_name,
            version=c.version,
            page=c.page,
            chunkId=c.chunk_id,
            excerpt=c.text,
        )
        for c in used_chunks
    ]
    return AskResponse(answer=answer, citations=citations)
