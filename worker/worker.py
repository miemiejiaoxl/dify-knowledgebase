import json
import logging
import os
import time
from pathlib import Path

import httpx
import pika
import yaml
from dotenv import load_dotenv

logging.basicConfig(
    level=logging.INFO,
    format="%(asctime)s [%(levelname)s] %(message)s",
)
logger = logging.getLogger(__name__)

MAX_RETRIES = 3


class DifyClientError(Exception):
    """不可重试的 Dify API 错误（如 400 参数错误）。"""
    pass


def load_config():
    env_path = Path(__file__).parent.parent / ".env"
    load_dotenv(env_path)

    yaml_config = {}
    yaml_path = Path(__file__).parent.parent / "config.yaml"
    if yaml_path.exists():
        with open(yaml_path, "r", encoding="utf-8") as f:
            yaml_config = yaml.safe_load(f) or {}

    rmq_yaml = yaml_config.get("rabbitmq", {})
    dify_yaml = yaml_config.get("dify", {})
    server_yaml = yaml_config.get("server", {})

    return {
        "rabbitmq": {
            "url": os.environ.get("RABBITMQ_URL", rmq_yaml.get("url", "")),
            "queue_name": os.environ.get("RABBITMQ_QUEUE_NAME", rmq_yaml.get("queue_name", "dify_job_queue")),
            "max_priority": int(os.environ.get("RABBITMQ_MAX_PRIORITY", rmq_yaml.get("max_priority", 3))),
        },
        "dify": {
            "api_base_url": os.environ.get("DIFY_API_BASE_URL", dify_yaml.get("api_base_url", "")),
            "api_key": os.environ.get("DIFY_API_KEY", dify_yaml.get("api_key", "")),
        },
        "server": {
            "host": os.environ.get("SERVER_HOST", server_yaml.get("host", "0.0.0.0")),
            "port": int(os.environ.get("SERVER_PORT", server_yaml.get("port", 8000))),
            "upload_dir": os.environ.get("UPLOAD_DIR", server_yaml.get("upload_dir", "./uploads")),
        },
    }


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
    if message.get("doc_form"):
        data_payload["doc_form"] = message["doc_form"]
    if message.get("embedding_model"):
        data_payload["embedding_model"] = message["embedding_model"]
    if message.get("embedding_model_provider"):
        data_payload["embedding_model_provider"] = message["embedding_model_provider"]

    logger.info(f"[{message['job_id']}] Dify data payload: {json.dumps(data_payload, indent=2, ensure_ascii=False)}")

    with open(file_path, "rb") as f:
        files = {"file": (message["original_filename"], f)}
        data = {"data": json.dumps(data_payload, ensure_ascii=False)}
        headers = {"Authorization": f"Bearer {dify['api_key']}"}

        with httpx.Client(timeout=120.0) as client:
            resp = client.post(url, headers=headers, files=files, data=data)

    if resp.status_code == 200:
        return resp.json()
    elif resp.status_code == 400:
        # 400 errors are not retryable (e.g. doc_form conflict)
        error_msg = resp.text
        try:
            error_data = resp.json()
            error_msg = error_data.get("message", resp.text)
        except Exception:
            pass
        raise DifyClientError(f"Dify API 400: {error_msg}")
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
        except DifyClientError as e:
            # 400 等不可重试错误，直接放弃
            logger.error(f"[{job_id}] Non-retryable error: {e}")
            cleanup_file(message)
            return False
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
