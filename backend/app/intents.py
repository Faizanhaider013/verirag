"""Platform-state questions answered directly from real app data.

Questions like "how many documents are indexed" or "which documents are
modified" are about VeriRAG itself, not about document content — routing
them through retrieval + an LLM would risk a hallucinated number. These are
matched narrowly (prototype-scope: a handful of known phrasings) and
answered straight from the database/verification module, with zero LLM
call and zero document retrieval.
"""

import re

from app.db import get_connection
from app.verification import list_modified_documents

_MODIFIED_DOCS_RE = re.compile(
    r"(which|what)\s+documents?\s+(have\s+been\s+|are\s+)?(modified|tampered|changed)", re.I
)
_DOC_COUNT_RE = re.compile(
    r"how\s+many\s+documents?\s+(are\s+there|do\s+(we|you)\s+have|are\s+(indexed|registered|uploaded))?",
    re.I,
)
_VERIFICATION_HOWTO_RE = re.compile(
    r"how\s+(does|do)\s+(the\s+)?(verification|integrity\s+check|blockchain)\s+work", re.I
)


def handle_platform_intent(question: str) -> str | None:
    """Returns a direct answer string if this is a platform question, else None."""
    q = question.strip()

    if _MODIFIED_DOCS_RE.search(q):
        modified = list_modified_documents()
        if not modified:
            return "No indexed documents currently fail their integrity check — all are Verified."
        names = ", ".join(f"{d['name']} ({d['id']})" for d in modified)
        return f"{len(modified)} document(s) have failed their integrity check (Modified): {names}."

    if _DOC_COUNT_RE.search(q):
        conn = get_connection()
        total = conn.execute("SELECT COUNT(*) AS n FROM documents").fetchone()["n"]
        indexed = conn.execute(
            "SELECT COUNT(*) AS n FROM documents WHERE status = 'indexed'"
        ).fetchone()["n"]
        return f"VeriRAG currently has {total} registered document(s), {indexed} of which are indexed and searchable by Ask AI."

    if _VERIFICATION_HOWTO_RE.search(q):
        return (
            "Each document's SHA-256 fingerprint is recorded when it's registered. "
            "Verification re-computes that fingerprint from the current file and "
            "compares it to the recorded one: an exact match means Verified, any "
            "difference means Modified. Modified documents are excluded as evidence "
            "for Ask AI answers."
        )

    return None
