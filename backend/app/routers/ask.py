from fastapi import APIRouter, Request

from app.config import MAX_QUESTION_LENGTH, QUERY_RATE_LIMIT
from app.intents import handle_platform_intent
from app.llm_client import LLMError, generate_answer
from app.prompts import INSUFFICIENT_EVIDENCE_MESSAGE, OUT_OF_SCOPE_MESSAGE
from app.querylog import log_query
from app.rate_limit import limiter
from app.retrieval import retrieve_context
from app.schemas import AskRequest, AskResponse, Source
from app.security import check_question
from app.verification import verify_documents

router = APIRouter()


def _is_cited(chunk, answer: str) -> bool:
    """A chunk counts as cited if its document name AND its chunk id both
    appear in the answer text. Deliberately format-agnostic (substring
    match, not a fixed regex) because LLMs vary the exact punctuation of
    the "Sources" list despite prompt instructions — e.g.
    "- Doc.txt, Page: 1, Chunk: C001" vs "[Source: Doc.txt, ..., Chunk: C001]"
    are both valid citations of the same chunk. This still only accepts
    chunks that were genuinely retrieved — it never invents a source the
    model merely mentions without the matching chunk id string.
    """
    return chunk.chunk_id is not None and chunk.chunk_id in answer and chunk.document_name in answer


def _cited_chunks(chunks, answer: str):
    return [c for c in chunks if _is_cited(c, answer)]


def _invalid_message(reason: str | None) -> str:
    return reason or "Your question could not be processed."


@router.post("/query", response_model=AskResponse)
@limiter.limit(QUERY_RATE_LIMIT)
def ask(request: Request, payload: AskRequest) -> AskResponse:
    question = payload.question

    # --- 1. Input rules: reject empty / oversized / prompt-injection before
    # any retrieval or LLM call is made. ---
    check = check_question(question)
    if check.status == "invalid":
        log_query(question, "invalid", check.reason)
        return AskResponse(status="invalid", answer=_invalid_message(check.reason), sources=[])
    if check.status == "blocked":
        log_query(question, "blocked", check.reason)
        return AskResponse(status="blocked", answer=OUT_OF_SCOPE_MESSAGE, sources=[])

    # --- 2. Platform intents: questions about VeriRAG itself, answered
    # from real app/verification data — no retrieval, no LLM call. ---
    platform_answer = handle_platform_intent(question)
    if platform_answer is not None:
        log_query(question, "ok", provider_used="platform")
        return AskResponse(status="ok", answer=platform_answer, sources=[], provider_used="platform")

    # --- 3 & 4. Retrieval across every accessible indexed document, then
    # the scope gate: no LLM call unless something cleared the threshold. ---
    chunks, excluded_modified_ids, _best_score = retrieve_context(question)
    if not chunks:
        reason = (
            f"{len(excluded_modified_ids)} candidate source(s) excluded as Modified"
            if excluded_modified_ids
            else "no chunk cleared the relevance threshold"
        )
        log_query(question, "out_of_scope", reason)
        return AskResponse(status="out_of_scope", answer=OUT_OF_SCOPE_MESSAGE, sources=[])

    # --- 5. Verification status per source (already excluded from `chunks`
    # if Modified and EXCLUDE_MODIFIED_SOURCES is on; this is just to label
    # the sources we do return). ---
    verification = verify_documents([c.document_id for c in chunks])

    # --- 6. Generation: Gemini primary, Grok fallback on failure. ---
    try:
        answer_text, provider_used = generate_answer(question, chunks)
    except LLMError as exc:
        log_query(question, "error", str(exc))
        return AskResponse(
            status="error",
            answer="The Ask AI service is busy right now. Please try again in a moment.",
            sources=[],
        )

    # --- 7. Post-checks: exact-match the two refusal strings to a precise
    # status, then validate every citation against what was actually
    # retrieved — the returned sources list is built from that retrieved
    # metadata, never parsed/trusted from the LLM's own text. ---
    # Containment rather than exact equality: the model sometimes appends a
    # (now-meaningless) "Sources" section after a refusal despite the exact-
    # reply instruction — the refusal sentence itself is still what matters.
    normalized = answer_text.strip()
    if OUT_OF_SCOPE_MESSAGE in normalized:
        log_query(question, "out_of_scope", "model refusal", provider_used=provider_used)
        return AskResponse(status="out_of_scope", answer=OUT_OF_SCOPE_MESSAGE, sources=[], provider_used=provider_used)
    if INSUFFICIENT_EVIDENCE_MESSAGE in normalized:
        log_query(question, "insufficient_evidence", "model refusal", provider_used=provider_used)
        return AskResponse(
            status="insufficient_evidence",
            answer=INSUFFICIENT_EVIDENCE_MESSAGE,
            sources=[],
            provider_used=provider_used,
        )

    used_chunks = _cited_chunks(chunks, answer_text)
    sources = [
        Source(
            doc_id=c.document_id,
            filename=c.document_name,
            version=c.version,
            page=c.page,
            chunk_id=c.chunk_id,
            verification=verification.get(c.document_id, "unknown"),
            excerpt=c.text,
        )
        for c in used_chunks
    ]

    log_query(question, "ok", sources_used=[s.doc_id for s in sources], provider_used=provider_used)
    return AskResponse(status="ok", answer=answer_text, sources=sources, provider_used=provider_used)


@router.get("/flags")
def get_flags(limit: int = 50):
    from app.querylog import recent_flags

    return recent_flags(limit)
