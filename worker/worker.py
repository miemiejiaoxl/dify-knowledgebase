import json
import logging
import time
from pathlib import Path

import httpx
import pika
import yaml

logging.basicConfig(
    level=logging.INFO,
    format="%(asctime)s [%(levelname)s] %(message)s",
)
logger = logging.getLogger(__name__)

MAX_RETRIES = 3


def load_config():
    config_path = Path(__file__).parent.parent / "config.yaml"
    with open(config_path, "r", encoding="utf-8") as f:
        return yaml.safe_load(f)


def upload_to_dify(config, message):
    """调用 Dify create-by-file API 上传文件。"""
    dify = config["dify"]
    base_url = dify["api_base_url"].rstrip("/")
    dataset_id = message["dataset_id"]
    url = f"{base_url}/datasets/{dataset_id}/document/create_by_file"

    file_path = Path(message["file_path"])
    if not file_path.exists():
        raise FileNotFoundError(f"File not found: {file_path}")

    data_payload = {
        "indexing_technique": message["indexing_technique"],
        "process_rule": message["process_rule"],
    }
    if message.get("embedding_model"):
        data_payload["embedding_model"] = message["embedding_model"]
    if message.get("embedding_model_provider"):
        data_payload["embedding_model_provider"] = message["embedding_model_provider"]

    with open(file_path, "rb") as f:
        files = {"file": (message["original_filename"], f)}
        data = {"data": json.dumps(data_payload, ensure_ascii=False)}
        headers = {"Authorization": f"Bearer {dify['api_key']}"}

        with httpx.Client(timeout=120.0) as client:
            resp = client.post(url, headers=headers, files=files, data=data)

    if resp.status_code == 200:
        return resp.json()
    else:
        raise Exception(f"Dify API error {resp.status_code}: {resp.text}")


def cleanup_file(message):
    """删除本地临时文件和目录。"""
    file_path = Path(message["file_path"])
    if file_path.exists():
        file_path.unlink()
    parent = file_path.parent
    if parent.exists() and not any(parent.iterdir()):
        parent.rmdir()


def process_message(config, body):
    """处理单条消息，含重试逻辑。"""
    message = json.loads(body)
    job_id = message["job_id"]
    filename = message["original_filename"]

    for attempt in range(1, MAX_RETRIES + 1):
        try:
            logger.info(f"[{job_id}] Uploading '{filename}' (attempt {attempt}/{MAX_RETRIES})")
            result = upload_to_dify(config, message)
            logger.info(f"[{job_id}] Upload success: {result.get('document', {}).get('id', 'unknown')}")
            cleanup_file(message)
            return True
        except Exception as e:
            logger.error(f"[{job_id}] Attempt {attempt} failed: {e}")
            if attempt < MAX_RETRIES:
                wait = 2 ** attempt
                logger.info(f"[{job_id}] Retrying in {wait}s...")
                time.sleep(wait)

    logger.error(f"[{job_id}] All {MAX_RETRIES} attempts failed for '{filename}'")
    return False


def main():
    config = load_config()
    rmq = config["rabbitmq"]

    params = pika.URLParameters(rmq["url"])
    connection = pika.BlockingConnection(params)
    channel = connection.channel()

    channel.queue_declare(
        queue=rmq["queue_name"],
        durable=True,
        arguments={"x-max-priority": rmq["max_priority"]},
    )

    channel.basic_qos(prefetch_count=1)

    def callback(ch, method, properties, body):
        try:
            process_message(config, body)
        except Exception as e:
            logger.error(f"Unexpected error: {e}")
        finally:
            ch.basic_ack(delivery_tag=method.delivery_tag)

    channel.basic_consume(queue=rmq["queue_name"], on_message_callback=callback)

    logger.info(f"Worker started. Consuming from '{rmq['queue_name']}'...")
    try:
        channel.start_consuming()
    except KeyboardInterrupt:
        logger.info("Worker stopped.")
        channel.stop_consuming()
    finally:
        connection.close()


if __name__ == "__main__":
    main()
