from fastapi import APIRouter, Response
import httpx
from backend.config import get_config

router = APIRouter(prefix="/api/models", tags=["models"])


def _dify_headers():
    config = get_config()
    return {
        "Authorization": f"Bearer {config['dify']['api_key']}",
        "Content-Type": "application/json",
    }


@router.get("/embedding")
async def list_embedding_models():
    config = get_config()
    base = config["dify"]["api_base_url"].rstrip("/")
    async with httpx.AsyncClient() as client:
        resp = await client.get(
            f"{base}/workspaces/current/models/model-types/text-embedding",
            headers=_dify_headers(),
        )
    return Response(content=resp.content, status_code=resp.status_code, media_type="application/json")
