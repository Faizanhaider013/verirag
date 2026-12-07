"""Query audit logging for the Ask AI endpoint.

Every call to /api/query is recorded here — timestamp, status, why it was
flagged (if it was), which sources were used, and which LLM provider
answered — so GET /api/flags can surface recent blocked/invalid/errored
queries. API keys are never part of this data, so there's nothing to
accidentally log.
"""

import json
from datetime import datetime, timezone

from app.db import get_connection


def log_query(
    question: str,
    status: str,
    flag_reason: str | None = None,
    sources_used: list[str] | None = None,
    provider_used: str | None = None,
) -> None:
    conn = get_connection()
    conn.execute(
        """
        INSERT INTO query_logs (timestamp, question, status, flag_reason, sources_used, provider_used)
        VALUES (?, ?, ?, ?, ?, ?)
        """,
        (
            datetime.now(timezone.utc).isoformat(),
            question[:1000],
            status,
            flag_reason,
            json.dumps(sources_used or []),
            provider_used,
        ),
    )
    conn.commit()


_FLAGGED_STATUSES = ("invalid", "blocked", "out_of_scope", "insufficient_evidence", "error")


def recent_flags(limit: int = 50) -> list[dict]:
    conn = get_connection()
    placeholders = ",".join("?" for _ in _FLAGGED_STATUSES)
    rows = conn.execute(
        f"""
        SELECT timestamp, question, status, flag_reason, sources_used, provider_used
        FROM query_logs
        WHERE status IN ({placeholders})
        ORDER BY id DESC
        LIMIT ?
        """,
        (*_FLAGGED_STATUSES, limit),
    ).fetchall()
    return [dict(row) for row in rows]
