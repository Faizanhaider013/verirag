"""Provider-agnostic LLM client for the Ask AI endpoint.

Sends ASK_AI_SYSTEM_PROMPT (backend/prompts/ask_ai_system.txt) as the system
message to whichever provider is configured, with Gemini as the primary
provider and Grok as an automatic fallback on error/timeout/429 — never a
manual, user-facing choice.

Known limitation: this uses the `google-generativeai` SDK, which Google has
marked end-of-support in favor of `google-genai`. It is still functional
(verified against the live API) and swapping SDKs is a larger, separate
migration — noted here rather than silently deferred.
"""

import os

from app.config import LLM_MAX_OUTPUT_TOKENS, LLM_TEMPERATURE, LLM_TIMEOUT_SECONDS
from app.prompts import ASK_AI_SYSTEM_PROMPT
from app.schemas import RetrievedChunk


class LLMError(Exception):
    """Raised when no configured provider could produce an answer."""


def _format_context(chunks: list[RetrievedChunk]) -> str:
    if not chunks:
        return "No document context was retrieved for this question."
    parts = []
    for c in chunks:
        integrity = " | Integrity: MODIFIED since registration" if c.verification == "modified" else ""
        parts.append(
            f"[Document: {c.document_name} | Page: {c.page or 'N/A'} | "
            f"Chunk: {c.chunk_id or 'N/A'}{integrity}]\n{c.text}"
        )
    return "\n\n".join(parts)


def _build_user_message(question: str, chunks: list[RetrievedChunk]) -> str:
    return (
        f"Retrieved document context:\n{_format_context(chunks)}\n\n"
        f"User question: {question}"
    )


def _call_gemini(question: str, chunks: list[RetrievedChunk]) -> str:
    import google.generativeai as genai

    api_key = os.environ.get("GEMINI_API_KEY")
    if not api_key:
        raise LLMError("GEMINI_API_KEY is not configured")

    genai.configure(api_key=api_key)
    model = genai.GenerativeModel(
        model_name=os.getenv("GEMINI_MODEL", "gemini-3.5-flash-lite"),
        system_instruction=ASK_AI_SYSTEM_PROMPT,
    )
    response = model.generate_content(
        _build_user_message(question, chunks),
        generation_config=genai.types.GenerationConfig(
            temperature=LLM_TEMPERATURE,
            max_output_tokens=LLM_MAX_OUTPUT_TOKENS,
        ),
        request_options={"timeout": LLM_TIMEOUT_SECONDS},
    )
    return response.text


def _call_grok(question: str, chunks: list[RetrievedChunk]) -> str:
    from openai import OpenAI

    api_key = os.environ.get("XAI_API_KEY")
    if not api_key:
        raise LLMError("XAI_API_KEY is not configured")

    client = OpenAI(api_key=api_key, base_url="https://api.x.ai/v1", timeout=LLM_TIMEOUT_SECONDS)
    completion = client.chat.completions.create(
        model=os.getenv("GROK_MODEL", "grok-2-latest"),
        messages=[
            {"role": "system", "content": ASK_AI_SYSTEM_PROMPT},
            {"role": "user", "content": _build_user_message(question, chunks)},
        ],
        temperature=LLM_TEMPERATURE,
        max_tokens=LLM_MAX_OUTPUT_TOKENS,
        timeout=LLM_TIMEOUT_SECONDS,
    )
    return completion.choices[0].message.content


def _call(provider: str, question: str, chunks: list[RetrievedChunk]) -> str:
    # Named dispatch (not a dict of function references captured at import
    # time) so that patching app.llm_client._call_gemini / _call_grok — in
    # tests, or via monkeypatching to exercise the fallback path — actually
    # takes effect.
    if provider == "gemini":
        return _call_gemini(question, chunks)
    if provider == "grok":
        return _call_grok(question, chunks)
    raise LLMError(f"Unsupported LLM_PROVIDER: {provider!r} (expected 'gemini' or 'grok')")


def generate_answer(question: str, chunks: list[RetrievedChunk]) -> tuple[str, str]:
    """Returns (answer_text, provider_actually_used)."""
    primary = os.getenv("LLM_PROVIDER", "gemini").lower()
    if primary not in ("gemini", "grok"):
        raise LLMError(f"Unsupported LLM_PROVIDER: {primary!r} (expected 'gemini' or 'grok')")
    fallback = "grok" if primary == "gemini" else "gemini"

    try:
        return _call(primary, question, chunks), primary
    except Exception as primary_exc:  # noqa: BLE001 - any provider failure triggers fallback
        fallback_key_env = "XAI_API_KEY" if fallback == "grok" else "GEMINI_API_KEY"
        if not os.environ.get(fallback_key_env):
            raise LLMError(
                f"{primary} failed ({primary_exc}) and no fallback provider is configured"
            ) from primary_exc
        try:
            return _call(fallback, question, chunks), fallback
        except Exception as fallback_exc:  # noqa: BLE001
            raise LLMError(
                f"Both providers failed — {primary}: {primary_exc}; {fallback}: {fallback_exc}"
            ) from fallback_exc
