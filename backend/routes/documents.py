from fastapi import APIRouter, Response
import httpx
from backend.config import get_config

router = APIRouter(prefix="/api/datasets/{dataset_id}/documents", tags=["documents"])


def _dify_headers():
    config = get_config()
    return {
        "Authorization": f"Bearer {config['dify']['api_key']}",
        "Content-Type": "application/json",
    }


def _dify_base():
    config = get_config()
    return config["dify"]["api_base_url"].rstrip("/")


@router.get("")
async def list_documents(dataset_id: str, page: int = 1, limit: int = 20, keyword: str = ""):
    params = {"page": page, "limit": limit}
    if keyword:
        params["keyword"] = keyword
    async with httpx.AsyncClient() as client:
        resp = await client.get(
            f"{_dify_base()}/datasets/{dataset_id}/documents",
            headers=_dify_headers(),
            params=params,
        )
    return Response(content=resp.content, status_code=resp.status_code, media_type="application/json")


@router.delete("/{document_id}")
async def delete_document(dataset_id: str, document_id: str):
    async with httpx.AsyncClient() as client:
        resp = await client.delete(
            f"{_dify_base()}/datasets/{dataset_id}/documents/{document_id}",
            headers=_dify_headers(),
        )
    return Response(content=resp.content, status_code=resp.status_code, media_type="application/json")


@router.get("/{document_id}/indexing-status")
async def get_indexing_status(dataset_id: str, document_id: str):
    async with httpx.AsyncClient() as client:
        resp = await client.get(
            f"{_dify_base()}/datasets/{dataset_id}/documents/{document_id}/indexing-status",
            headers=_dify_headers(),
        )
    return Response(content=resp.content, status_code=resp.status_code, media_type="application/json")
