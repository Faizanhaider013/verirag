"""Provider-agnostic LLM client for the Ask AI endpoint.

Sends ASK_AI_SYSTEM_PROMPT as the system message to whichever provider
LLM_PROVIDER selects (Gemini or Grok), per section 9 of the system prompt.
"""

import os

from app.prompts import ASK_AI_SYSTEM_PROMPT
from app.schemas import RetrievedChunk


def _format_context(chunks: list[RetrievedChunk]) -> str:
    if not chunks:
        return "No document context was retrieved for this question."
    parts = []
    for c in chunks:
        parts.append(
            f"[Document: {c.document_name} | Page: {c.page or 'N/A'} | "
            f"Chunk: {c.chunk_id or 'N/A'}]\n{c.text}"
        )
    return "\n\n".join(parts)


def _build_user_message(question: str, chunks: list[RetrievedChunk]) -> str:
    return (
        f"Retrieved document context:\n{_format_context(chunks)}\n\n"
        f"User question: {question}"
    )


def _call_gemini(question: str, chunks: list[RetrievedChunk]) -> str:
    import google.generativeai as genai

    genai.configure(api_key=os.environ["GEMINI_API_KEY"])
    model = genai.GenerativeModel(
        model_name=os.getenv("GEMINI_MODEL", "gemini-3.5-flash-lite"),
        system_instruction=ASK_AI_SYSTEM_PROMPT,
    )
    response = model.generate_content(_build_user_message(question, chunks))
    return response.text


def _call_grok(question: str, chunks: list[RetrievedChunk]) -> str:
    from openai import OpenAI

    client = OpenAI(api_key=os.environ["XAI_API_KEY"], base_url="https://api.x.ai/v1")
    completion = client.chat.completions.create(
        model=os.getenv("GROK_MODEL", "grok-2-latest"),
        messages=[
            {"role": "system", "content": ASK_AI_SYSTEM_PROMPT},
            {"role": "user", "content": _build_user_message(question, chunks)},
        ],
    )
    return completion.choices[0].message.content


def generate_answer(question: str, chunks: list[RetrievedChunk]) -> str:
    provider = os.getenv("LLM_PROVIDER", "gemini").lower()
    if provider == "grok":
        return _call_grok(question, chunks)
    if provider == "gemini":
        return _call_gemini(question, chunks)
    raise ValueError(f"Unsupported LLM_PROVIDER: {provider!r} (expected 'gemini' or 'grok')")
