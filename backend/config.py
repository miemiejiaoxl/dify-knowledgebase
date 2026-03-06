import os
import yaml
from pathlib import Path
from dotenv import load_dotenv

_config = None


def load_config():
    global _config

    # 加载 .env 文件
    env_path = Path(__file__).parent.parent / ".env"
    load_dotenv(env_path)

    # 优先从环境变量构建配置，缺失时降级读 config.yaml
    yaml_config = {}
    yaml_path = Path(__file__).parent.parent / "config.yaml"
    if yaml_path.exists():
        with open(yaml_path, "r", encoding="utf-8") as f:
            yaml_config = yaml.safe_load(f) or {}

    rmq_yaml = yaml_config.get("rabbitmq", {})
    dify_yaml = yaml_config.get("dify", {})
    server_yaml = yaml_config.get("server", {})

    _config = {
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
    return _config


def get_config():
    if _config is None:
        load_config()
    return _config
