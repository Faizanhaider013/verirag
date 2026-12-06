from fastapi import APIRouter, Form, HTTPException, UploadFile

from app.db import get_connection
from app.ingestion import delete_document, ingest_document, reindex_document

router = APIRouter()


@router.post("/documents")
async def upload_document(
    file: UploadFile,
    document_id: str = Form(...),
    name: str = Form(...),
    category: str = Form("General"),
    version: str = Form("1.0"),
):
    data = await file.read()
    result = ingest_document(
        document_id, name, category, version, data, file.filename or name
    )
    if result["status"] == "failed":
        raise HTTPException(status_code=422, detail=result["error"])
    return {"documentId": document_id, **result}


@router.get("/documents")
def list_documents():
    conn = get_connection()
    rows = conn.execute(
        "SELECT id, name, category, version, status, chunk_count, uploaded_at "
        "FROM documents ORDER BY uploaded_at DESC"
    ).fetchall()
    return [dict(row) for row in rows]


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
