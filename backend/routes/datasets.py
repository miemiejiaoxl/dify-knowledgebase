from fastapi import APIRouter, Request, Response
import httpx
from backend.config import get_config

router = APIRouter(prefix="/api/datasets", tags=["datasets"])


def _dify_headers():
    config = get_config()
    return {
        "Authorization": f"Bearer {config['dify']['api_key']}",
        "Content-Type": "application/json",
    }


def _dify_url(path: str = ""):
    config = get_config()
    base = config["dify"]["api_base_url"].rstrip("/")
    return f"{base}/datasets{path}"


@router.get("")
async def list_datasets(page: int = 1, limit: int = 20):
    async with httpx.AsyncClient() as client:
        resp = await client.get(
            _dify_url(),
            headers=_dify_headers(),
            params={"page": page, "limit": limit},
        )
    return Response(content=resp.content, status_code=resp.status_code, media_type="application/json")


@router.post("")
async def create_dataset(request: Request):
    body = await request.body()
    async with httpx.AsyncClient() as client:
        resp = await client.post(
            _dify_url(),
            headers=_dify_headers(),
            content=body,
        )
    return Response(content=resp.content, status_code=resp.status_code, media_type="application/json")


@router.get("/{dataset_id}")
async def get_dataset(dataset_id: str):
    async with httpx.AsyncClient() as client:
        resp = await client.get(
            _dify_url(f"/{dataset_id}"),
            headers=_dify_headers(),
        )
    return Response(content=resp.content, status_code=resp.status_code, media_type="application/json")


@router.patch("/{dataset_id}")
async def update_dataset(dataset_id: str, request: Request):
    body = await request.body()
    async with httpx.AsyncClient() as client:
        resp = await client.patch(
            _dify_url(f"/{dataset_id}"),
            headers=_dify_headers(),
            content=body,
        )
    return Response(content=resp.content, status_code=resp.status_code, media_type="application/json")


@router.delete("/{dataset_id}")
async def delete_dataset(dataset_id: str):
    async with httpx.AsyncClient() as client:
        resp = await client.delete(
            _dify_url(f"/{dataset_id}"),
            headers=_dify_headers(),
        )
    return Response(content=resp.content, status_code=resp.status_code, media_type="application/json")
