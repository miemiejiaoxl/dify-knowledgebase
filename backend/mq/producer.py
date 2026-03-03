import json
import pika
from backend.config import get_config


def get_connection():
    config = get_config()
    params = pika.URLParameters(config["rabbitmq"]["url"])
    return pika.BlockingConnection(params)


def ensure_queue(channel):
    config = get_config()
    channel.queue_declare(
        queue=config["rabbitmq"]["queue_name"],
        durable=True,
        arguments={"x-max-priority": config["rabbitmq"]["max_priority"]},
    )


def publish_job(message: dict, priority: int = 0):
    config = get_config()
    connection = get_connection()
    try:
        channel = connection.channel()
        ensure_queue(channel)
        channel.basic_publish(
            exchange="",
            routing_key=config["rabbitmq"]["queue_name"],
            body=json.dumps(message, ensure_ascii=False),
            properties=pika.BasicProperties(
                delivery_mode=2,
                priority=min(priority, config["rabbitmq"]["max_priority"]),
                content_type="application/json",
            ),
        )
    finally:
        connection.close()
