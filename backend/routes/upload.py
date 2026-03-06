import json
import uuid
from datetime import datetime, timezone
from pathlib import Path

from fastapi import APIRouter, File, Form, UploadFile
from backend.config import get_config
from backend.mq.producer import publish_jobs_batch

router = APIRouter(tags=["upload"])


@router.post("/api/datasets/{dataset_id}/upload")
async def upload_files(
    dataset_id: str,
    files: list[UploadFile] = File(...),
    config: str = Form(...),
):
    """接收文件和配置，保存文件到本地，发送 RabbitMQ 消息。"""
    upload_config = json.loads(config)
    priority = upload_config.get("priority", 0)
    segmentation_mode = upload_config.get("segmentation_mode", "generic")
    indexing_technique = upload_config.get("indexing_technique", "high_quality")
    embedding_model = upload_config.get("embedding_model", "")
    embedding_model_provider = upload_config.get("embedding_model_provider", "")

    # 构建 process_rule 和 doc_form
    if segmentation_mode == "hierarchical":
        hs = upload_config.get("hierarchical_settings", {})
        doc_form = "hierarchical_model"
        process_rule = {
            "mode": "hierarchical",
            "rules": {
                "pre_processing_rules": [
                    {"id": "remove_extra_spaces", "enabled": True},
                    {"id": "remove_urls_emails", "enabled": False},
                ],
                "segmentation": {
                    "separator": hs.get("parent_separator", "\n"),
                    "max_tokens": hs.get("parent_max_tokens", 1000),
                },
                "parent_mode": "paragraph",
                "subchunk_segmentation": {
                    "separator": hs.get("subchunk_separator", "\n"),
                    "max_tokens": hs.get("subchunk_max_tokens", 200),
                    "chunk_overlap": hs.get("subchunk_chunk_overlap", 50),
                },
            },
        }
    else:
        gs = upload_config.get("generic_settings", {})
        doc_form = "text_model"
        process_rule = {
            "mode": "custom",
            "rules": {
                "pre_processing_rules": [
                    {"id": "remove_extra_spaces", "enabled": True},
                    {"id": "remove_urls_emails", "enabled": False},
                ],
                "segmentation": {
                    "separator": gs.get("separator", "\n"),
                    "max_tokens": gs.get("max_tokens", 500),
                    "chunk_overlap": gs.get("chunk_overlap", 50),
                },
            },
        }

    app_config = get_config()
    upload_dir = Path(app_config["server"]["upload_dir"])

    jobs = []
    messages = []
    for file in files:
        job_id = str(uuid.uuid4())
        job_dir = upload_dir / job_id
        job_dir.mkdir(parents=True, exist_ok=True)

        # 流式写入文件，避免一次性加载到内存
        file_path = job_dir / file.filename
        with open(file_path, "wb") as f:
            while chunk := await file.read(65536):
                f.write(chunk)

        # 构建消息
        message = {
            "job_id": job_id,
            "dataset_id": dataset_id,
            "file_path": str(file_path),
            "original_filename": file.filename,
            "indexing_technique": indexing_technique,
            "doc_form": doc_form,
            "process_rule": process_rule,
            "embedding_model": embedding_model,
            "embedding_model_provider": embedding_model_provider,
            "created_at": datetime.now(timezone.utc).isoformat(),
        }

        messages.append(message)
        jobs.append({"job_id": job_id, "filename": file.filename, "priority": priority})

    # 批量发布到 RabbitMQ（单连接）
    publish_jobs_batch(messages, priority=priority)

    return {"jobs": jobs, "total": len(jobs)}
