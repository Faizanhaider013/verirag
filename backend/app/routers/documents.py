from fastapi import APIRouter, Form, HTTPException, UploadFile

from app.db import get_connection
from app.ingestion import delete_document, get_version_history, ingest_document, reindex_document
from app.verification import verify_document

router = APIRouter()


@router.post("/documents")
async def upload_document(
    file: UploadFile,
    document_id: str = Form(...),
    name: str = Form(...),
    category: str = Form("General"),
    version: str = Form("1.0"),
    description: str = Form(""),
    uploaded_by: str = Form(""),
):
    # A fresh upload must never silently overwrite an existing document's
    # record — ingest_document's UPSERT is relied on by reindex_document,
    # which deliberately reuses the same id to refresh content, so the
    # collision guard belongs here rather than in ingest_document itself.
    conn = get_connection()
    existing = conn.execute(
        "SELECT id FROM documents WHERE id = ?", (document_id,)
    ).fetchone()
    if existing:
        raise HTTPException(
            status_code=409,
            detail=f"Document id {document_id} already exists. Each registration must use a unique id.",
        )

    data = await file.read()
    result = ingest_document(
        document_id, name, category, version, data, file.filename or name,
        description, uploaded_by,
    )
    if result["status"] == "duplicate":
        raise HTTPException(status_code=409, detail=result["error"])
    if result["status"] == "failed":
        raise HTTPException(status_code=422, detail=result["error"])
    return {"documentId": document_id, **result}


def _load_document(document_id: str) -> dict | None:
    conn = get_connection()
    row = conn.execute(
        "SELECT id, name, category, version, status, error, chunk_count, uploaded_at, "
        "description, uploaded_by, size_bytes, content_hash FROM documents WHERE id = ?",
        (document_id,),
    ).fetchone()
    if not row:
        return None
    doc = dict(row)
    doc["verification"] = verify_document(doc["id"])
    doc["version_history"] = get_version_history(doc["id"])
    return doc


@router.get("/documents")
def list_documents():
    conn = get_connection()
    rows = conn.execute(
        "SELECT id FROM documents ORDER BY uploaded_at DESC"
    ).fetchall()
    return [_load_document(row["id"]) for row in rows]


@router.get("/documents/{document_id}")
def get_document(document_id: str):
    doc = _load_document(document_id)
    if not doc:
        raise HTTPException(status_code=404, detail="Document not found")
    return doc


@router.delete("/documents/{document_id}")
def remove_document(document_id: str):
    if not delete_document(document_id):
        raise HTTPException(status_code=404, detail="Document not found")
    return {"documentId": document_id, "deleted": True}


@router.post("/documents/{document_id}/reindex")
def reindex(document_id: str):
    try:
        result = reindex_document(document_id)
    except ValueError as exc:
        raise HTTPException(status_code=404, detail=str(exc)) from exc
    if result["status"] == "failed":
        raise HTTPException(status_code=422, detail=result["error"])
    return {"documentId": document_id, **result}


@router.get("/documents/{document_id}/verify")
def verify(document_id: str):
    status = verify_document(document_id)
    if status == "unknown":
        raise HTTPException(status_code=404, detail="Document not found")
    return {"documentId": document_id, "verification": status}
