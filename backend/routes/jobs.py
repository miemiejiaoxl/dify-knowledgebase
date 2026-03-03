from fastapi import APIRouter
import httpx
from backend.config import get_config

router = APIRouter(prefix="/api/jobs", tags=["jobs"])


@router.get("")
async def get_queue_status():
    """查询 RabbitMQ 队列中的消息数量。"""
    config = get_config()
    queue_name = config["rabbitmq"]["queue_name"]

    amqp_url = config["rabbitmq"]["url"]
    try:
        parts = amqp_url.replace("amqp://", "").rstrip("/")
        auth_host = parts.split("@")
        credentials = auth_host[0]
        host = auth_host[1].split(":")[0]

        mgmt_url = f"http://{host}:15672/api/queues/%2F/{queue_name}"
        user, password = credentials.split(":")

        async with httpx.AsyncClient() as client:
            resp = await client.get(
                mgmt_url,
                auth=(user, password),
                timeout=5.0,
            )

        if resp.status_code == 200:
            data = resp.json()
            return {
                "queue_name": queue_name,
                "messages": data.get("messages", 0),
                "messages_ready": data.get("messages_ready", 0),
                "messages_unacknowledged": data.get("messages_unacknowledged", 0),
                "consumers": data.get("consumers", 0),
            }
        else:
            return {"queue_name": queue_name, "error": f"Management API returned {resp.status_code}"}
    except Exception as e:
        return {"queue_name": queue_name, "error": str(e)}
