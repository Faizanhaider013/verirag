from dotenv import load_dotenv

load_dotenv()

from pathlib import Path

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from slowapi.errors import RateLimitExceeded
from slowapi.middleware import SlowAPIMiddleware

from app.db import init_db
from app.ingestion import ingest_document
from app.rate_limit import limiter
from app.routers.ask import router as ask_router
from app.routers.documents import router as documents_router

app = FastAPI(title="VeriRAG Backend", version="0.1.0")

app.state.limiter = limiter
app.add_exception_handler(RateLimitExceeded, lambda request, exc: _rate_limited(request, exc))
app.add_middleware(SlowAPIMiddleware)

app.add_middleware(
    CORSMiddleware,
    allow_origins=["http://localhost:5173"],
    allow_methods=["*"],
    allow_headers=["*"],
)

app.include_router(ask_router, prefix="/api", tags=["ask"])
app.include_router(documents_router, prefix="/api", tags=["documents"])

SAMPLE_DOCS_DIR = Path(__file__).resolve().parent.parent / "documents"

# Seed documents use the same IDs as the frontend's existing Documents
# section mock records, so Ask AI citations for them link back to the
# correct (already "Verified") record instead of a dangling ID.
SEED_DOCUMENTS = [
    ("DOC-1042", "Data_Retention_Policy.txt", "Policy", "1.2"),
    ("DOC-1031", "Incident_Response_Plan.txt", "Security", "2.1"),
    ("DOC-1038", "Employee_Code_of_Conduct.txt", "HR", "3.0"),
]


def _rate_limited(request, exc):
    from fastapi.responses import JSONResponse

    return JSONResponse(
        status_code=429,
        content={"status": "error", "answer": "Too many requests — please slow down.", "sources": []},
    )


@app.on_event("startup")
def seed_sample_documents() -> None:
    init_db()
    for document_id, filename, category, version in SEED_DOCUMENTS:
        path = SAMPLE_DOCS_DIR / filename
        if not path.exists():
            continue
        ingest_document(document_id, filename, category, version, path.read_bytes(), filename)


@app.get("/health")
def health():
    return {"status": "ok"}
