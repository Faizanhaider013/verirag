"""Centralized, env-driven configuration for the Ask AI query pipeline.

Keeping these as module-level values read once at import time (rather than
scattered os.getenv calls) makes the tuning knobs easy to find and makes
the tuning script (scripts/tune_threshold.py) and tests able to import and
override them consistently.
"""

import os

TOP_K = int(os.getenv("TOP_K", "4"))

# Cosine similarity floor a chunk must clear to be used as evidence.
# Tuned from real data (scripts/tune_threshold.py) against the Gemini
# gemini-embedding-001 model and the seed corpus: in-scope questions
# scored 0.616-0.785, off-topic questions scored 0.487-0.602 — a clean
# gap, with 0.60 sitting just above the off-topic ceiling. Re-run the
# script after indexing your own documents; this is a starting point,
# not a universal constant.
RELEVANCE_THRESHOLD = float(os.getenv("RELEVANCE_THRESHOLD", "0.60"))

# Verification status and RAG retrieval are deliberately independent: a
# document's integrity check must never decide whether it's searchable.
# When true, chunks belonging to a document whose current on-disk hash no
# longer matches the hash recorded at ingestion time are dropped before
# they ever reach the LLM. Default is false — Modified documents stay
# searchable, but every source returned carries its real verification
# status (see Source.verification) so the UI/LLM can flag it clearly
# instead of silently hiding it. Set true only if you want retrieval
# itself to enforce a stricter integrity gate.
EXCLUDE_MODIFIED_SOURCES = os.getenv("EXCLUDE_MODIFIED_SOURCES", "false").lower() in (
    "1",
    "true",
    "yes",
)

MAX_QUESTION_LENGTH = int(os.getenv("MAX_QUESTION_LENGTH", "500"))

# slowapi rate-limit string, e.g. "30/minute". 10/minute was too low for
# normal interactive use (a short back-and-forth conversation plus a
# regenerate or two exhausts it), which made Ask AI look broken rather than
# rate-limited — the frontend also now surfaces a 429 as a proper banner
# instead of a generic connection error (see askQuestion in mockApi.ts).
QUERY_RATE_LIMIT = os.getenv("QUERY_RATE_LIMIT", "30/minute")

LLM_TIMEOUT_SECONDS = int(os.getenv("LLM_TIMEOUT_SECONDS", "20"))
LLM_TEMPERATURE = float(os.getenv("LLM_TEMPERATURE", "0.2"))
LLM_MAX_OUTPUT_TOKENS = int(os.getenv("LLM_MAX_OUTPUT_TOKENS", "800"))

# Document upload size cap (Documents module), independent of the Ask AI knobs above.
MAX_UPLOAD_SIZE_MB = int(os.getenv("MAX_UPLOAD_SIZE_MB", "20"))
MAX_UPLOAD_SIZE_BYTES = MAX_UPLOAD_SIZE_MB * 1024 * 1024
