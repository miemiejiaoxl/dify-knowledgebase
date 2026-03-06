from fastapi import APIRouter
import httpx
from backend.config import get_config

router = APIRouter(prefix="/api/jobs", tags=["jobs"])


def _parse_rmq_credentials(amqp_url: str):
    """从 amqp URL 解析出 host、user、password。"""
    parts = amqp_url.replace("amqp://", "").rstrip("/")
    auth_host = parts.split("@")
    credentials = auth_host[0]
    host = auth_host[1].split(":")[0]
    user, password = credentials.split(":")
    return host, user, password


@router.get("")
async def get_queue_status():
    """查询 RabbitMQ 队列的完整状态信息。"""
    config = get_config()
    queue_name = config["rabbitmq"]["queue_name"]
    amqp_url = config["rabbitmq"]["url"]

    try:
        host, user, password = _parse_rmq_credentials(amqp_url)
        mgmt_url = f"http://{host}:15672/api/queues/%2F/{queue_name}"

        async with httpx.AsyncClient() as client:
            resp = await client.get(mgmt_url, auth=(user, password), timeout=5.0)

        if resp.status_code != 200:
            return {"queue_name": queue_name, "error": f"Management API returned {resp.status_code}"}

        data = resp.json()
        msg_stats = data.get("message_stats", {})

        result = {
            "queue_name": queue_name,
            "state": data.get("state", "unknown"),
            "idle_since": data.get("idle_since", ""),

            # 消息计数
            "messages": data.get("messages", 0),
            "messages_ready": data.get("messages_ready", 0),
            "messages_unacknowledged": data.get("messages_unacknowledged", 0),

            # 消息体积（字节）
            "message_bytes": data.get("message_bytes", 0),
            "message_bytes_ready": data.get("message_bytes_ready", 0),
            "message_bytes_unacknowledged": data.get("message_bytes_unacknowledged", 0),

            # 内存
            "memory": data.get("memory", 0),

            # 速率 (msg/s)
            "publish_rate": msg_stats.get("publish_details", {}).get("rate", 0),
            "deliver_rate": msg_stats.get("deliver_details", {}).get("rate", 0),
            "ack_rate": msg_stats.get("ack_details", {}).get("rate", 0),

            # 累计统计
            "total_published": msg_stats.get("publish", 0),
            "total_delivered": msg_stats.get("deliver", 0),
            "total_acked": msg_stats.get("ack", 0),

            # 消费者
            "consumers": data.get("consumers", 0),
            "consumer_details": [
                {
                    "consumer_tag": c.get("consumer_tag", ""),
                    "channel_details": c.get("channel_details", {}).get("name", ""),
                    "prefetch_count": c.get("prefetch_count", 0),
                    "ack_required": c.get("ack_required", True),
                }
                for c in data.get("consumer_details", [])
            ],
        }
        return result

    except Exception as e:
        return {"queue_name": queue_name, "error": str(e)}
