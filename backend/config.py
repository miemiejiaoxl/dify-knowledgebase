import yaml
from pathlib import Path

_config = None

def load_config():
    global _config
    config_path = Path(__file__).parent.parent / "config.yaml"
    with open(config_path, "r", encoding="utf-8") as f:
        _config = yaml.safe_load(f)
    return _config

def get_config():
    if _config is None:
        load_config()
    return _config
