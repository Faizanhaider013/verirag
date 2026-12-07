"""SQLite storage for document metadata, chunks, and embeddings.

This is the single knowledge-base store the Documents upload flow and the
Ask AI retrieval pipeline both read/write — there is no separate,
disconnected store for "sample" vs "uploaded" documents.
"""

import sqlite3
import threading
from pathlib import Path

DATA_DIR = Path(__file__).resolve().parent.parent / "data"
DATA_DIR.mkdir(exist_ok=True)
DB_PATH = DATA_DIR / "verirag.db"

STORAGE_DIR = Path(__file__).resolve().parent.parent / "storage"
STORAGE_DIR.mkdir(exist_ok=True)

# FastAPI runs sync `def` routes in a thread-pool, so a single shared
# sqlite3.Connection (the old approach here) is used concurrently from
# multiple OS threads — sqlite3 connections are explicitly not safe for
# that even with check_same_thread=False, which only disables the same-
# thread assertion, not actual concurrency safety. Symptom in practice:
# the first request of a batch succeeds, later concurrent ones intermittently
# fail or see inconsistent state. Fix: one connection per thread (sqlite3
# supports many connections to the same file) plus WAL mode, which lets
# SQLite itself handle concurrent readers and a serialized writer safely.
_local = threading.local()


def get_connection() -> sqlite3.Connection:
    conn = getattr(_local, "conn", None)
    if conn is None:
        conn = sqlite3.connect(DB_PATH, check_same_thread=False)
        conn.row_factory = sqlite3.Row
        conn.execute("PRAGMA foreign_keys = ON")
        conn.execute("PRAGMA journal_mode = WAL")
        conn.execute("PRAGMA busy_timeout = 5000")
        _local.conn = conn
    return conn


def init_db() -> None:
    conn = get_connection()
    conn.executescript(
        """
        CREATE TABLE IF NOT EXISTS documents (
            id TEXT PRIMARY KEY,
            name TEXT NOT NULL,
            category TEXT NOT NULL,
            version TEXT NOT NULL,
            content_hash TEXT NOT NULL,
            original_filename TEXT NOT NULL,
            file_path TEXT NOT NULL,
            status TEXT NOT NULL DEFAULT 'processing',
            error TEXT,
            chunk_count INTEGER NOT NULL DEFAULT 0,
            uploaded_at TEXT NOT NULL,
            description TEXT NOT NULL DEFAULT '',
            uploaded_by TEXT NOT NULL DEFAULT '',
            size_bytes INTEGER NOT NULL DEFAULT 0
        );

        CREATE TABLE IF NOT EXISTS document_versions (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            document_id TEXT NOT NULL REFERENCES documents(id) ON DELETE CASCADE,
            version TEXT NOT NULL,
            content_hash TEXT NOT NULL,
            size_bytes INTEGER NOT NULL DEFAULT 0,
            uploaded_at TEXT NOT NULL
        );

        CREATE INDEX IF NOT EXISTS idx_document_versions_document_id ON document_versions(document_id);

        CREATE TABLE IF NOT EXISTS chunks (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            document_id TEXT NOT NULL REFERENCES documents(id) ON DELETE CASCADE,
            chunk_id TEXT NOT NULL,
            page INTEGER,
            text TEXT NOT NULL,
            embedding TEXT NOT NULL
        );

        CREATE INDEX IF NOT EXISTS idx_chunks_document_id ON chunks(document_id);

        CREATE TABLE IF NOT EXISTS query_logs (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            timestamp TEXT NOT NULL,
            question TEXT NOT NULL,
            status TEXT NOT NULL,
            flag_reason TEXT,
            sources_used TEXT,
            provider_used TEXT
        );
        """
    )
    _migrate_documents_columns(conn)
    conn.commit()


def _migrate_documents_columns(conn: sqlite3.Connection) -> None:
    """Lightweight migration for DBs created before these columns existed.

    CREATE TABLE IF NOT EXISTS leaves an already-existing `documents` table
    untouched, so a dev DB from before this change needs these added
    explicitly. SQLite has no "ADD COLUMN IF NOT EXISTS", so check first.
    """
    existing = {row["name"] for row in conn.execute("PRAGMA table_info(documents)")}
    migrations = {
        "description": "ALTER TABLE documents ADD COLUMN description TEXT NOT NULL DEFAULT ''",
        "uploaded_by": "ALTER TABLE documents ADD COLUMN uploaded_by TEXT NOT NULL DEFAULT ''",
        "size_bytes": "ALTER TABLE documents ADD COLUMN size_bytes INTEGER NOT NULL DEFAULT 0",
    }
    for column, statement in migrations.items():
        if column not in existing:
            conn.execute(statement)
