import json
import logging
import pika
from backend.config import get_config

logger = logging.getLogger(__name__)

_connection = None
_channel = None


def _get_channel():
    """获取或创建单例 RabbitMQ channel，复用 TCP 连接。"""
    global _connection, _channel
    config = get_config()
    rmq = config["rabbitmq"]

    if _connection is None or _connection.is_closed:
        params = pika.URLParameters(rmq["url"])
        _connection = pika.BlockingConnection(params)
        _channel = None

    if _channel is None or _channel.is_closed:
        _channel = _connection.channel()
        _channel.queue_declare(
            queue=rmq["queue_name"],
            durable=True,
            arguments={"x-max-priority": rmq["max_priority"]},
        )

    return _channel


def publish_job(message: dict, priority: int = 0):
    config = get_config()
    rmq = config["rabbitmq"]
    channel = _get_channel()
    channel.basic_publish(
        exchange="",
        routing_key=rmq["queue_name"],
        body=json.dumps(message, ensure_ascii=False),
        properties=pika.BasicProperties(
            delivery_mode=2,
            priority=min(priority, rmq["max_priority"]),
            content_type="application/json",
        ),
    )


def publish_jobs_batch(messages: list[dict], priority: int = 0):
    """批量发布消息到 RabbitMQ，复用单个连接和 channel。"""
    config = get_config()
    rmq = config["rabbitmq"]
    channel = _get_channel()
    props = pika.BasicProperties(
        delivery_mode=2,
        priority=min(priority, rmq["max_priority"]),
        content_type="application/json",
    )
    for msg in messages:
        channel.basic_publish(
            exchange="",
            routing_key=rmq["queue_name"],
            body=json.dumps(msg, ensure_ascii=False),
            properties=props,
        )
    logger.info(f"Batch published {len(messages)} messages to {rmq['queue_name']}")


def close_connection():
    """关闭单例连接，用于应用关闭时清理。"""
    global _connection, _channel
    try:
        if _connection and not _connection.is_closed:
            _connection.close()
    except Exception as e:
        logger.warning(f"Error closing RabbitMQ connection: {e}")
    finally:
        _connection = None
        _channel = None
