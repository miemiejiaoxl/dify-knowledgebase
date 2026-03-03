# Dify 文档处理管道 - 实现计划

> **For Claude:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task.

**Goal:** 构建 React + FastAPI + RabbitMQ Worker 文档处理管道，将本地文件按优先级批量上传到 Dify 知识库。

**Architecture:** React (Vite + Ant Design) 前端调用 Python FastAPI 后端，后端代理 Dify API 并将上传任务发送到 RabbitMQ 优先级队列，独立 Python Worker 消费队列并调用 Dify 上传 API。

**Tech Stack:** Python (FastAPI, pika, httpx), React (Vite, Ant Design, Axios), RabbitMQ

**Design doc:** `docs/plans/2026-03-03-document-pipeline-design.md`

**Existing Dify API docs:** `文档/` 和 `数据集/` 目录下的 md 文件

---

## Task 1: 项目脚手架 + 配置

**Files:**
- Modify: `config.yaml`
- Create: `backend/__init__.py`
- Create: `backend/config.py`
- Create: `backend/requirements.txt`
- Create: `worker/__init__.py`
- Create: `worker/requirements.txt`
- Create: `.gitignore`

**Step 1: 扩展 config.yaml**

将现有 `config.yaml` 从只有 rabbitmq 配置扩展为完整配置：

```yaml
rabbitmq:
  max_priority: 3
  queue_name: dify_job_queue
  url: amqp://user:root@localhost:5672/

dify:
  api_base_url: http://192.168.199.182/v1
  api_key: dataset-ru6CLza4dlhGo7DBu4hAEn6H

server:
  host: 0.0.0.0
  port: 8000
  upload_dir: ./uploads
```

**Step 2: 创建 backend/config.py**

```python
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
```

**Step 3: 创建 backend/__init__.py（空文件）和 worker/__init__.py（空文件）**

**Step 4: 创建 backend/requirements.txt**

```
fastapi
uvicorn[standard]
pika
pyyaml
httpx
python-multipart
```

**Step 5: 创建 worker/requirements.txt**

```
pika
pyyaml
httpx
```

**Step 6: 创建 .gitignore**

```
uploads/
__pycache__/
*.pyc
node_modules/
dist/
.env
*.egg-info/
```

**Step 7: 创建 uploads 目录**

```bash
mkdir -p uploads
```

**Step 8: 安装 Python 依赖**

```bash
cd backend && pip install -r requirements.txt
cd ../worker && pip install -r requirements.txt
```

---

## Task 2: FastAPI 后端入口

**Files:**
- Create: `backend/main.py`
- Create: `backend/routes/__init__.py`

**Step 1: 创建 backend/routes/__init__.py（空文件）**

**Step 2: 创建 backend/main.py**

```python
from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from backend.config import load_config

app = FastAPI(title="Dify Document Pipeline")

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

@app.on_event("startup")
async def startup():
    load_config()

@app.get("/api/health")
async def health():
    return {"status": "ok"}
```

**Step 3: 验证后端启动**

```bash
cd <project_root>
python -m uvicorn backend.main:app --reload --port 8000
```

访问 `http://localhost:8000/api/health` 应返回 `{"status": "ok"}`。确认后 Ctrl+C 停止。

**Step 4: Commit**

```bash
git add backend/ worker/ config.yaml .gitignore uploads/
git commit -m "feat: project scaffolding with FastAPI backend, config, and worker skeleton"
```

---

## Task 3: RabbitMQ 生产者模块

**Files:**
- Create: `backend/mq/__init__.py`
- Create: `backend/mq/producer.py`

**Step 1: 创建 backend/mq/__init__.py（空文件）**

**Step 2: 创建 backend/mq/producer.py**

```python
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
    """发送一条作业消息到 RabbitMQ 优先级队列。

    Args:
        message: 作业消息字典（会被 JSON 序列化）
        priority: 消息优先级 0-3
    """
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
                delivery_mode=2,  # 持久化
                priority=min(priority, config["rabbitmq"]["max_priority"]),
                content_type="application/json",
            ),
        )
    finally:
        connection.close()
```

**Step 3: Commit**

```bash
git add backend/mq/
git commit -m "feat: add RabbitMQ producer module with priority queue support"
```

---

## Task 4: 知识库代理路由 (datasets)

**Files:**
- Create: `backend/routes/datasets.py`
- Modify: `backend/main.py`（注册路由）

**Reference:** `数据集/doc1.md`（GET 列表）, `数据集/doc2.md`（POST 创建）, `数据集/doc3.md`（GET 详情）, `数据集/doc4.md`（DELETE）, `数据集/doc5.md`（PATCH 更新）

**Step 1: 创建 backend/routes/datasets.py**

```python
from fastapi import APIRouter, Request, Response
import httpx
from backend.config import get_config

router = APIRouter(prefix="/api/datasets", tags=["datasets"])


def _dify_headers():
    config = get_config()
    return {
        "Authorization": f"Bearer {config['dify']['api_key']}",
        "Content-Type": "application/json",
    }


def _dify_url(path: str = ""):
    config = get_config()
    base = config["dify"]["api_base_url"].rstrip("/")
    return f"{base}/datasets{path}"


@router.get("")
async def list_datasets(page: int = 1, limit: int = 20):
    async with httpx.AsyncClient() as client:
        resp = await client.get(
            _dify_url(),
            headers=_dify_headers(),
            params={"page": page, "limit": limit},
        )
    return Response(content=resp.content, status_code=resp.status_code, media_type="application/json")


@router.post("")
async def create_dataset(request: Request):
    body = await request.body()
    async with httpx.AsyncClient() as client:
        resp = await client.post(
            _dify_url(),
            headers=_dify_headers(),
            content=body,
        )
    return Response(content=resp.content, status_code=resp.status_code, media_type="application/json")


@router.get("/{dataset_id}")
async def get_dataset(dataset_id: str):
    async with httpx.AsyncClient() as client:
        resp = await client.get(
            _dify_url(f"/{dataset_id}"),
            headers=_dify_headers(),
        )
    return Response(content=resp.content, status_code=resp.status_code, media_type="application/json")


@router.patch("/{dataset_id}")
async def update_dataset(dataset_id: str, request: Request):
    body = await request.body()
    async with httpx.AsyncClient() as client:
        resp = await client.patch(
            _dify_url(f"/{dataset_id}"),
            headers=_dify_headers(),
            content=body,
        )
    return Response(content=resp.content, status_code=resp.status_code, media_type="application/json")


@router.delete("/{dataset_id}")
async def delete_dataset(dataset_id: str):
    async with httpx.AsyncClient() as client:
        resp = await client.delete(
            _dify_url(f"/{dataset_id}"),
            headers=_dify_headers(),
        )
    return Response(content=resp.content, status_code=resp.status_code, media_type="application/json")
```

**Step 2: 注册路由到 main.py**

在 `backend/main.py` 添加：

```python
from backend.routes.datasets import router as datasets_router

# 在 app 定义之后添加
app.include_router(datasets_router)
```

**Step 3: Commit**

```bash
git add backend/routes/datasets.py backend/main.py
git commit -m "feat: add datasets proxy routes for Dify API"
```

---

## Task 5: 文档代理路由 + 嵌入模型路由

**Files:**
- Create: `backend/routes/documents.py`
- Create: `backend/routes/models.py`
- Modify: `backend/main.py`（注册路由）

**Reference:** `文档/doc8.md`（GET 文档列表）, `文档/doc7.md`（DELETE 文档）, `文档/doc5.md`（GET 嵌入状态）, `文档/model.md`（GET 嵌入模型）

**Step 1: 创建 backend/routes/documents.py**

```python
from fastapi import APIRouter, Response
import httpx
from backend.config import get_config

router = APIRouter(prefix="/api/datasets/{dataset_id}/documents", tags=["documents"])


def _dify_headers():
    config = get_config()
    return {
        "Authorization": f"Bearer {config['dify']['api_key']}",
        "Content-Type": "application/json",
    }


def _dify_base():
    config = get_config()
    return config["dify"]["api_base_url"].rstrip("/")


@router.get("")
async def list_documents(dataset_id: str, page: int = 1, limit: int = 20, keyword: str = ""):
    params = {"page": page, "limit": limit}
    if keyword:
        params["keyword"] = keyword
    async with httpx.AsyncClient() as client:
        resp = await client.get(
            f"{_dify_base()}/datasets/{dataset_id}/documents",
            headers=_dify_headers(),
            params=params,
        )
    return Response(content=resp.content, status_code=resp.status_code, media_type="application/json")


@router.delete("/{document_id}")
async def delete_document(dataset_id: str, document_id: str):
    async with httpx.AsyncClient() as client:
        resp = await client.delete(
            f"{_dify_base()}/datasets/{dataset_id}/documents/{document_id}",
            headers=_dify_headers(),
        )
    return Response(content=resp.content, status_code=resp.status_code, media_type="application/json")


@router.get("/{document_id}/indexing-status")
async def get_indexing_status(dataset_id: str, document_id: str):
    async with httpx.AsyncClient() as client:
        resp = await client.get(
            f"{_dify_base()}/datasets/{dataset_id}/documents/{document_id}/indexing-status",
            headers=_dify_headers(),
        )
    return Response(content=resp.content, status_code=resp.status_code, media_type="application/json")
```

**Step 2: 创建 backend/routes/models.py**

```python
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
```

**Step 3: 注册路由到 main.py**

在 `backend/main.py` 添加：

```python
from backend.routes.documents import router as documents_router
from backend.routes.models import router as models_router

app.include_router(documents_router)
app.include_router(models_router)
```

**Step 4: Commit**

```bash
git add backend/routes/documents.py backend/routes/models.py backend/main.py
git commit -m "feat: add document and embedding model proxy routes"
```

---

## Task 6: 上传路由（核心 - 文件接收 + RabbitMQ 消息）

**Files:**
- Create: `backend/routes/upload.py`
- Modify: `backend/main.py`（注册路由）

**Step 1: 创建 backend/routes/upload.py**

```python
import json
import uuid
from datetime import datetime, timezone
from pathlib import Path

from fastapi import APIRouter, File, Form, UploadFile
from backend.config import get_config
from backend.mq.producer import publish_job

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

    # 构建 process_rule
    if segmentation_mode == "hierarchical":
        hs = upload_config.get("hierarchical_settings", {})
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
                },
            },
        }
    else:
        gs = upload_config.get("generic_settings", {})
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
    for file in files:
        job_id = str(uuid.uuid4())
        job_dir = upload_dir / job_id
        job_dir.mkdir(parents=True, exist_ok=True)

        # 保存文件
        file_path = job_dir / file.filename
        content = await file.read()
        file_path.write_bytes(content)

        # 构建消息
        message = {
            "job_id": job_id,
            "dataset_id": dataset_id,
            "file_path": str(file_path),
            "original_filename": file.filename,
            "indexing_technique": indexing_technique,
            "process_rule": process_rule,
            "embedding_model": embedding_model,
            "embedding_model_provider": embedding_model_provider,
            "created_at": datetime.now(timezone.utc).isoformat(),
        }

        # 发送到 RabbitMQ
        publish_job(message, priority=priority)

        jobs.append({"job_id": job_id, "filename": file.filename, "priority": priority})

    return {"jobs": jobs, "total": len(jobs)}
```

**Step 2: 注册路由到 main.py**

在 `backend/main.py` 添加：

```python
from backend.routes.upload import router as upload_router

app.include_router(upload_router)
```

**Step 3: Commit**

```bash
git add backend/routes/upload.py backend/main.py
git commit -m "feat: add upload route with file save and RabbitMQ job publishing"
```

---

## Task 7: 作业状态路由

**Files:**
- Create: `backend/routes/jobs.py`
- Modify: `backend/main.py`（注册路由）

**Step 1: 创建 backend/routes/jobs.py**

使用 RabbitMQ Management HTTP API 查询队列状态。注意：这需要 RabbitMQ Management 插件启用（默认端口 15672）。

```python
from fastapi import APIRouter
import httpx
from backend.config import get_config

router = APIRouter(prefix="/api/jobs", tags=["jobs"])


@router.get("")
async def get_queue_status():
    """查询 RabbitMQ 队列中的消息数量。"""
    config = get_config()
    queue_name = config["rabbitmq"]["queue_name"]

    # 从 AMQP URL 提取 host 和认证信息用于 Management API
    amqp_url = config["rabbitmq"]["url"]
    # amqp://user:root@localhost:5672/ -> user:root@localhost
    try:
        # 解析 AMQP URL
        parts = amqp_url.replace("amqp://", "").rstrip("/")
        auth_host = parts.split("@")
        credentials = auth_host[0]  # user:root
        host = auth_host[1].split(":")[0]  # localhost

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
```

**Step 2: 注册路由到 main.py**

在 `backend/main.py` 添加：

```python
from backend.routes.jobs import router as jobs_router

app.include_router(jobs_router)
```

**Step 3: Commit**

```bash
git add backend/routes/jobs.py backend/main.py
git commit -m "feat: add job queue status route via RabbitMQ Management API"
```

---

## Task 8: Worker（RabbitMQ 消费者 + Dify 上传）

**Files:**
- Create: `worker/worker.py`

**Step 1: 创建 worker/worker.py**

```python
import json
import logging
import os
import sys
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

    # 构建 data JSON（Dify 需要的 metadata + process_rule）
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
    # 如果父目录为空，也删除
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
```

**Step 2: 验证 Worker 可启动**

```bash
python -m worker.worker
```

如果 RabbitMQ 在运行，应显示 "Worker started. Consuming from 'dify_job_queue'..."。Ctrl+C 停止。

**Step 3: Commit**

```bash
git add worker/worker.py
git commit -m "feat: add RabbitMQ worker with retry logic and Dify upload"
```

---

## Task 9: React 前端脚手架

**Files:**
- Create: `frontend/` 目录（通过 Vite 脚手架）
- Modify: `frontend/vite.config.js`（添加代理）
- Create: `frontend/src/config.js`
- Create: `frontend/src/api/client.js`

**Step 1: 创建 Vite + React 项目**

```bash
cd <project_root>
npm create vite@latest frontend -- --template react
cd frontend
npm install
npm install antd react-router-dom axios @ant-design/icons
```

**Step 2: 配置 Vite 代理**

替换 `frontend/vite.config.js` 为：

```javascript
import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

export default defineConfig({
  plugins: [react()],
  server: {
    port: 3000,
    proxy: {
      '/api': {
        target: 'http://localhost:8000',
        changeOrigin: true,
      },
    },
  },
})
```

**Step 3: 创建 frontend/src/config.js**

```javascript
const config = {
  apiBaseUrl: '/api',
}

export default config
```

**Step 4: 创建 frontend/src/api/client.js**

```javascript
import axios from 'axios'
import config from '../config'

const client = axios.create({
  baseURL: config.apiBaseUrl,
  timeout: 30000,
})

// 知识库 API
export const listDatasets = (page = 1, limit = 20) =>
  client.get('/datasets', { params: { page, limit } })

export const createDataset = (data) =>
  client.post('/datasets', data)

export const getDataset = (id) =>
  client.get(`/datasets/${id}`)

export const updateDataset = (id, data) =>
  client.patch(`/datasets/${id}`, data)

export const deleteDataset = (id) =>
  client.delete(`/datasets/${id}`)

// 文档 API
export const listDocuments = (datasetId, page = 1, limit = 20, keyword = '') =>
  client.get(`/datasets/${datasetId}/documents`, { params: { page, limit, keyword } })

export const deleteDocument = (datasetId, documentId) =>
  client.delete(`/datasets/${datasetId}/documents/${documentId}`)

// 上传 API
export const uploadFiles = (datasetId, files, uploadConfig) => {
  const formData = new FormData()
  files.forEach((file) => formData.append('files', file))
  formData.append('config', JSON.stringify(uploadConfig))
  return client.post(`/datasets/${datasetId}/upload`, formData, {
    headers: { 'Content-Type': 'multipart/form-data' },
    timeout: 120000,
  })
}

// 嵌入模型 API
export const listEmbeddingModels = () =>
  client.get('/models/embedding')

// 作业队列 API
export const getQueueStatus = () =>
  client.get('/jobs')

export default client
```

**Step 5: Commit**

```bash
git add frontend/
git commit -m "feat: scaffold React frontend with Vite, Ant Design, and API client"
```

---

## Task 10: React 前端 - App 路由 + 布局

**Files:**
- Modify: `frontend/src/App.jsx`
- Modify: `frontend/src/main.jsx`
- Delete: `frontend/src/App.css`（不需要）

**Step 1: 替换 frontend/src/main.jsx**

```jsx
import React from 'react'
import ReactDOM from 'react-dom/client'
import { BrowserRouter } from 'react-router-dom'
import App from './App'

ReactDOM.createRoot(document.getElementById('root')).render(
  <React.StrictMode>
    <BrowserRouter>
      <App />
    </BrowserRouter>
  </React.StrictMode>,
)
```

**Step 2: 替换 frontend/src/App.jsx**

```jsx
import { Routes, Route, Link, useLocation } from 'react-router-dom'
import { Layout, Menu } from 'antd'
import { DatabaseOutlined, CloudUploadOutlined } from '@ant-design/icons'
import DatasetList from './pages/DatasetList'
import DatasetDetail from './pages/DatasetDetail'
import JobQueue from './pages/JobQueue'

const { Header, Content } = Layout

function App() {
  const location = useLocation()

  const menuItems = [
    { key: '/', icon: <DatabaseOutlined />, label: <Link to="/">知识库</Link> },
    { key: '/jobs', icon: <CloudUploadOutlined />, label: <Link to="/jobs">作业队列</Link> },
  ]

  return (
    <Layout style={{ minHeight: '100vh' }}>
      <Header style={{ display: 'flex', alignItems: 'center' }}>
        <div style={{ color: '#fff', fontSize: 18, fontWeight: 'bold', marginRight: 40 }}>
          知识库管理系统
        </div>
        <Menu
          theme="dark"
          mode="horizontal"
          selectedKeys={[location.pathname === '/jobs' ? '/jobs' : '/']}
          items={menuItems}
          style={{ flex: 1 }}
        />
      </Header>
      <Content style={{ padding: '24px', background: '#f5f5f5' }}>
        <Routes>
          <Route path="/" element={<DatasetList />} />
          <Route path="/datasets/:id" element={<DatasetDetail />} />
          <Route path="/jobs" element={<JobQueue />} />
        </Routes>
      </Content>
    </Layout>
  )
}

export default App
```

**Step 3: 创建占位页面文件（下面的 Task 会填充内容）**

创建 `frontend/src/pages/DatasetList.jsx`:
```jsx
export default function DatasetList() {
  return <div>DatasetList placeholder</div>
}
```

创建 `frontend/src/pages/DatasetDetail.jsx`:
```jsx
export default function DatasetDetail() {
  return <div>DatasetDetail placeholder</div>
}
```

创建 `frontend/src/pages/JobQueue.jsx`:
```jsx
export default function JobQueue() {
  return <div>JobQueue placeholder</div>
}
```

**Step 4: 验证前端启动**

```bash
cd frontend
npm run dev
```

访问 `http://localhost:3000`，应看到导航栏和 placeholder 页面。

**Step 5: Commit**

```bash
git add frontend/src/
git commit -m "feat: add React routing with layout, navigation, and placeholder pages"
```

---

## Task 11: 知识库列表页 + 创建弹窗

**Files:**
- Modify: `frontend/src/pages/DatasetList.jsx`
- Create: `frontend/src/components/CreateDatasetModal.jsx`

**Step 1: 创建 frontend/src/components/CreateDatasetModal.jsx**

```jsx
import { Modal, Form, Input } from 'antd'

export default function CreateDatasetModal({ open, onCancel, onOk, loading }) {
  const [form] = Form.useForm()

  const handleOk = async () => {
    const values = await form.validateFields()
    await onOk(values)
    form.resetFields()
  }

  return (
    <Modal
      title="创建知识库"
      open={open}
      onOk={handleOk}
      onCancel={() => { form.resetFields(); onCancel() }}
      confirmLoading={loading}
      okText="创建"
      cancelText="取消"
    >
      <Form form={form} layout="vertical">
        <Form.Item
          name="name"
          label="知识库名称"
          rules={[{ required: true, message: '请输入知识库名称' }]}
        >
          <Input placeholder="输入知识库名称" />
        </Form.Item>
        <Form.Item name="description" label="描述">
          <Input.TextArea rows={3} placeholder="输入描述（可选）" />
        </Form.Item>
      </Form>
    </Modal>
  )
}
```

**Step 2: 实现 frontend/src/pages/DatasetList.jsx**

```jsx
import { useState, useEffect, useCallback } from 'react'
import { useNavigate } from 'react-router-dom'
import { Table, Button, Space, Modal, message, Tag } from 'antd'
import { PlusOutlined, DeleteOutlined, EyeOutlined, ReloadOutlined } from '@ant-design/icons'
import { listDatasets, createDataset, deleteDataset } from '../api/client'
import CreateDatasetModal from '../components/CreateDatasetModal'

export default function DatasetList() {
  const navigate = useNavigate()
  const [datasets, setDatasets] = useState([])
  const [loading, setLoading] = useState(false)
  const [total, setTotal] = useState(0)
  const [page, setPage] = useState(1)
  const [createOpen, setCreateOpen] = useState(false)
  const [createLoading, setCreateLoading] = useState(false)

  const fetchDatasets = useCallback(async (p = page) => {
    setLoading(true)
    try {
      const res = await listDatasets(p, 10)
      setDatasets(res.data.data || [])
      setTotal(res.data.total || 0)
    } catch (e) {
      message.error('加载知识库列表失败')
    } finally {
      setLoading(false)
    }
  }, [page])

  useEffect(() => {
    fetchDatasets(page)
  }, [page])

  const handleCreate = async (values) => {
    setCreateLoading(true)
    try {
      await createDataset({ ...values, indexing_technique: 'high_quality' })
      message.success('知识库创建成功')
      setCreateOpen(false)
      fetchDatasets(1)
      setPage(1)
    } catch (e) {
      message.error('创建失败')
    } finally {
      setCreateLoading(false)
    }
  }

  const handleDelete = (record) => {
    Modal.confirm({
      title: '确认删除',
      content: `确定要删除知识库 "${record.name}" 吗？此操作不可撤销。`,
      okText: '删除',
      okType: 'danger',
      cancelText: '取消',
      onOk: async () => {
        try {
          await deleteDataset(record.id)
          message.success('删除成功')
          fetchDatasets()
        } catch (e) {
          message.error('删除失败')
        }
      },
    })
  }

  const columns = [
    { title: '名称', dataIndex: 'name', key: 'name' },
    { title: '描述', dataIndex: 'description', key: 'description', render: (v) => v || '无描述' },
    { title: '文档数量', dataIndex: 'document_count', key: 'document_count', render: (v) => v || 0 },
    { title: '字数', dataIndex: 'word_count', key: 'word_count', render: (v) => v || 0 },
    {
      title: '创建时间', dataIndex: 'created_at', key: 'created_at',
      render: (v) => new Date(v * 1000).toLocaleString('zh-CN'),
    },
    {
      title: '嵌入模型', dataIndex: 'embedding_model', key: 'embedding_model',
      render: (v) => v ? <Tag color="green">{v}</Tag> : <Tag color="red">未设置</Tag>,
    },
    {
      title: '操作', key: 'action',
      render: (_, record) => (
        <Space>
          <Button type="primary" size="small" icon={<EyeOutlined />} onClick={() => navigate(`/datasets/${record.id}`)}>
            详情
          </Button>
          <Button danger size="small" icon={<DeleteOutlined />} onClick={() => handleDelete(record)}>
            删除
          </Button>
        </Space>
      ),
    },
  ]

  return (
    <div style={{ background: '#fff', padding: 24, borderRadius: 8 }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 16 }}>
        <h2 style={{ margin: 0 }}>知识库列表</h2>
        <Space>
          <Button icon={<ReloadOutlined />} onClick={() => fetchDatasets()}>刷新</Button>
          <Button type="primary" icon={<PlusOutlined />} onClick={() => setCreateOpen(true)}>创建知识库</Button>
        </Space>
      </div>
      <Table
        columns={columns}
        dataSource={datasets}
        rowKey="id"
        loading={loading}
        pagination={{
          current: page,
          total,
          pageSize: 10,
          onChange: (p) => setPage(p),
          showTotal: (t) => `共 ${t} 条`,
        }}
      />
      <CreateDatasetModal
        open={createOpen}
        onCancel={() => setCreateOpen(false)}
        onOk={handleCreate}
        loading={createLoading}
      />
    </div>
  )
}
```

**Step 3: Commit**

```bash
git add frontend/src/pages/DatasetList.jsx frontend/src/components/CreateDatasetModal.jsx
git commit -m "feat: implement DatasetList page with create and delete functionality"
```

---

## Task 12: 上传弹窗组件（含优先级选择）

**Files:**
- Create: `frontend/src/components/UploadModal.jsx`
- Create: `frontend/src/components/PrioritySelect.jsx`

**Step 1: 创建 frontend/src/components/PrioritySelect.jsx**

```jsx
import { Select, Tag } from 'antd'

const PRIORITY_OPTIONS = [
  { value: 0, label: '低', color: 'default' },
  { value: 1, label: '中', color: 'blue' },
  { value: 2, label: '高', color: 'orange' },
  { value: 3, label: '紧急', color: 'red' },
]

export default function PrioritySelect({ value, onChange }) {
  return (
    <Select value={value} onChange={onChange} style={{ width: '100%' }}>
      {PRIORITY_OPTIONS.map((opt) => (
        <Select.Option key={opt.value} value={opt.value}>
          <Tag color={opt.color}>{opt.value}</Tag> {opt.label}
        </Select.Option>
      ))}
    </Select>
  )
}

export { PRIORITY_OPTIONS }
```

**Step 2: 创建 frontend/src/components/UploadModal.jsx**

```jsx
import { useState, useEffect } from 'react'
import { Modal, Form, Upload, Radio, InputNumber, Input, Select, Card, Row, Col, message } from 'antd'
import { InboxOutlined } from '@ant-design/icons'
import PrioritySelect from './PrioritySelect'
import { listEmbeddingModels, uploadFiles } from '../api/client'

const { Dragger } = Upload

export default function UploadModal({ open, onCancel, onSuccess, datasetId, currentEmbeddingModel }) {
  const [form] = Form.useForm()
  const [fileList, setFileList] = useState([])
  const [loading, setLoading] = useState(false)
  const [models, setModels] = useState([])
  const [segMode, setSegMode] = useState('generic')

  useEffect(() => {
    if (open) {
      loadModels()
      form.setFieldsValue({
        priority: 1,
        indexing_technique: 'high_quality',
        segmentation_mode: 'generic',
        generic_separator: '\\n',
        generic_max_tokens: 500,
        generic_chunk_overlap: 50,
        parent_separator: '\\n',
        parent_max_tokens: 1000,
        subchunk_separator: '\\n',
        subchunk_max_tokens: 200,
        embedding_model: currentEmbeddingModel || undefined,
      })
    }
  }, [open])

  const loadModels = async () => {
    try {
      const res = await listEmbeddingModels()
      const modelList = []
      if (res.data?.data) {
        res.data.data.forEach((provider) => {
          if (provider.models) {
            provider.models.forEach((m) => {
              modelList.push({ label: m.model, value: m.model, provider: provider.provider })
            })
          }
        })
      }
      setModels(modelList)
    } catch {
      message.warning('加载模型列表失败')
    }
  }

  const handleOk = async () => {
    if (fileList.length === 0) {
      message.warning('请选择要上传的文件')
      return
    }
    const values = await form.validateFields()
    setLoading(true)
    try {
      const selectedModel = models.find((m) => m.value === values.embedding_model)
      const uploadConfig = {
        indexing_technique: values.indexing_technique,
        priority: values.priority,
        segmentation_mode: values.segmentation_mode,
        embedding_model: values.embedding_model || '',
        embedding_model_provider: selectedModel?.provider || '',
      }
      if (values.segmentation_mode === 'generic') {
        uploadConfig.generic_settings = {
          separator: values.generic_separator,
          max_tokens: values.generic_max_tokens,
          chunk_overlap: values.generic_chunk_overlap,
        }
      } else {
        uploadConfig.hierarchical_settings = {
          parent_separator: values.parent_separator,
          parent_max_tokens: values.parent_max_tokens,
          subchunk_separator: values.subchunk_separator,
          subchunk_max_tokens: values.subchunk_max_tokens,
        }
      }
      const files = fileList.map((f) => f.originFileObj || f)
      await uploadFiles(datasetId, files, uploadConfig)
      message.success(`${fileList.length} 个文件已提交到上传队列`)
      setFileList([])
      form.resetFields()
      onSuccess?.()
    } catch (e) {
      message.error('上传失败: ' + (e.response?.data?.detail || e.message))
    } finally {
      setLoading(false)
    }
  }

  const uploadProps = {
    multiple: true,
    fileList,
    beforeUpload: () => false,
    onChange: ({ fileList: fl }) => setFileList(fl),
    accept: '.md,.pdf,.docx,.txt,.html,.csv,.xlsx,.json',
  }

  return (
    <Modal
      title="上传文件"
      open={open}
      onOk={handleOk}
      onCancel={() => { setFileList([]); form.resetFields(); onCancel() }}
      confirmLoading={loading}
      okText="上传"
      cancelText="取消"
      width={700}
    >
      <Form form={form} layout="vertical">
        <Form.Item label="选择文件">
          <Dragger {...uploadProps}>
            <p className="ant-upload-drag-icon"><InboxOutlined /></p>
            <p>点击或拖拽文件到此处上传</p>
            <p className="ant-upload-hint">支持 MD, PDF, DOCX, TXT 等格式，可多选</p>
          </Dragger>
        </Form.Item>

        <Form.Item name="priority" label="优先级" rules={[{ required: true }]}>
          <PrioritySelect />
        </Form.Item>

        <Form.Item name="indexing_technique" label="索引方式">
          <Radio.Group>
            <Radio.Button value="high_quality">高质量</Radio.Button>
            <Radio.Button value="economy">经济</Radio.Button>
          </Radio.Group>
        </Form.Item>

        <Form.Item name="segmentation_mode" label="分块模式">
          <Radio.Group onChange={(e) => setSegMode(e.target.value)}>
            <Radio.Button value="generic">通用模式</Radio.Button>
            <Radio.Button value="hierarchical">父子分块</Radio.Button>
          </Radio.Group>
        </Form.Item>

        {segMode === 'generic' ? (
          <Card size="small" title="通用模式设置">
            <Row gutter={16}>
              <Col span={8}>
                <Form.Item name="generic_separator" label="分段标识符">
                  <Input />
                </Form.Item>
              </Col>
              <Col span={8}>
                <Form.Item name="generic_max_tokens" label="分段长度">
                  <InputNumber min={100} max={5000} style={{ width: '100%' }} />
                </Form.Item>
              </Col>
              <Col span={8}>
                <Form.Item name="generic_chunk_overlap" label="分段重叠">
                  <InputNumber min={0} max={500} style={{ width: '100%' }} />
                </Form.Item>
              </Col>
            </Row>
          </Card>
        ) : (
          <Card size="small" title="父子分块设置">
            <Row gutter={16}>
              <Col span={12}>
                <h4>父块设置</h4>
                <Form.Item name="parent_separator" label="分隔符">
                  <Input />
                </Form.Item>
                <Form.Item name="parent_max_tokens" label="分段长度">
                  <InputNumber min={100} max={10000} style={{ width: '100%' }} />
                </Form.Item>
              </Col>
              <Col span={12}>
                <h4>子块设置</h4>
                <Form.Item name="subchunk_separator" label="分隔符">
                  <Input />
                </Form.Item>
                <Form.Item name="subchunk_max_tokens" label="分段长度">
                  <InputNumber min={50} max={5000} style={{ width: '100%' }} />
                </Form.Item>
              </Col>
            </Row>
          </Card>
        )}

        <Form.Item
          name="embedding_model"
          label="嵌入模型"
          rules={[{ required: true, message: '请选择嵌入模型' }]}
        >
          <Select
            placeholder="选择嵌入模型"
            options={models}
            disabled={!!currentEmbeddingModel}
          />
        </Form.Item>
      </Form>
    </Modal>
  )
}
```

**Step 3: Commit**

```bash
git add frontend/src/components/UploadModal.jsx frontend/src/components/PrioritySelect.jsx
git commit -m "feat: add UploadModal with priority selector and chunking config"
```

---

## Task 13: 知识库详情页 + 文档列表

**Files:**
- Modify: `frontend/src/pages/DatasetDetail.jsx`
- Create: `frontend/src/components/DocumentList.jsx`

**Step 1: 创建 frontend/src/components/DocumentList.jsx**

```jsx
import { Table, Button, Tag, Modal, message, Space } from 'antd'
import { DeleteOutlined } from '@ant-design/icons'
import { deleteDocument } from '../api/client'

const STATUS_MAP = {
  indexing: { text: '索引中', color: 'processing' },
  queuing: { text: '排队中', color: 'default' },
  parsing: { text: '解析中', color: 'processing' },
  splitting: { text: '分割中', color: 'processing' },
  completed: { text: '已完成', color: 'success' },
  finished: { text: '已完成', color: 'success' },
  error: { text: '错误', color: 'error' },
  failed: { text: '失败', color: 'error' },
}

export default function DocumentList({ datasetId, documents, loading, total, page, onPageChange, onRefresh }) {
  const handleDelete = (record) => {
    Modal.confirm({
      title: '确认删除',
      content: `确定要删除文档 "${record.name}" 吗？`,
      okText: '删除',
      okType: 'danger',
      cancelText: '取消',
      onOk: async () => {
        try {
          await deleteDocument(datasetId, record.id)
          message.success('文档删除成功')
          onRefresh?.()
        } catch {
          message.error('删除失败')
        }
      },
    })
  }

  const columns = [
    { title: '文档名称', dataIndex: 'name', key: 'name', ellipsis: true },
    {
      title: '状态', key: 'status',
      render: (_, record) => {
        const status = record.indexing_status || record.display_status || record.status || 'unknown'
        const info = STATUS_MAP[status] || { text: status, color: 'default' }
        return <Tag color={info.color}>{info.text}</Tag>
      },
    },
    { title: '字数', dataIndex: 'word_count', key: 'word_count', render: (v) => v || 0 },
    {
      title: '创建时间', dataIndex: 'created_at', key: 'created_at',
      render: (v) => new Date(v * 1000).toLocaleString('zh-CN'),
    },
    {
      title: '操作', key: 'action', width: 100,
      render: (_, record) => (
        <Button danger size="small" icon={<DeleteOutlined />} onClick={() => handleDelete(record)}>
          删除
        </Button>
      ),
    },
  ]

  return (
    <Table
      columns={columns}
      dataSource={documents}
      rowKey="id"
      loading={loading}
      pagination={{
        current: page,
        total,
        pageSize: 10,
        onChange: onPageChange,
        showTotal: (t) => `共 ${t} 条`,
      }}
    />
  )
}
```

**Step 2: 实现 frontend/src/pages/DatasetDetail.jsx**

```jsx
import { useState, useEffect, useCallback } from 'react'
import { useParams, useNavigate } from 'react-router-dom'
import { Button, Space, Descriptions, Tag, message, Input } from 'antd'
import { ArrowLeftOutlined, UploadOutlined, ReloadOutlined } from '@ant-design/icons'
import { getDataset, listDocuments } from '../api/client'
import DocumentList from '../components/DocumentList'
import UploadModal from '../components/UploadModal'

export default function DatasetDetail() {
  const { id } = useParams()
  const navigate = useNavigate()
  const [dataset, setDataset] = useState(null)
  const [documents, setDocuments] = useState([])
  const [docLoading, setDocLoading] = useState(false)
  const [docTotal, setDocTotal] = useState(0)
  const [docPage, setDocPage] = useState(1)
  const [uploadOpen, setUploadOpen] = useState(false)
  const [keyword, setKeyword] = useState('')

  const fetchDataset = async () => {
    try {
      const res = await getDataset(id)
      setDataset(res.data)
    } catch {
      message.error('加载知识库信息失败')
    }
  }

  const fetchDocuments = useCallback(async (p = docPage, kw = keyword) => {
    setDocLoading(true)
    try {
      const res = await listDocuments(id, p, 10, kw)
      setDocuments(res.data.data || [])
      setDocTotal(res.data.total || 0)
    } catch {
      message.error('加载文档列表失败')
    } finally {
      setDocLoading(false)
    }
  }, [id, docPage, keyword])

  useEffect(() => {
    fetchDataset()
  }, [id])

  useEffect(() => {
    fetchDocuments(docPage, keyword)
  }, [docPage])

  const handleUploadSuccess = () => {
    setUploadOpen(false)
    fetchDocuments(1)
    setDocPage(1)
    fetchDataset()
  }

  return (
    <div style={{ background: '#fff', padding: 24, borderRadius: 8 }}>
      <div style={{ marginBottom: 16 }}>
        <Button icon={<ArrowLeftOutlined />} onClick={() => navigate('/')}>返回</Button>
      </div>

      {dataset && (
        <Descriptions title={dataset.name} bordered column={2} style={{ marginBottom: 24 }}>
          <Descriptions.Item label="描述">{dataset.description || '无描述'}</Descriptions.Item>
          <Descriptions.Item label="文档数量">{dataset.document_count || 0}</Descriptions.Item>
          <Descriptions.Item label="字数">{dataset.word_count || 0}</Descriptions.Item>
          <Descriptions.Item label="嵌入模型">
            {dataset.embedding_model ? <Tag color="green">{dataset.embedding_model}</Tag> : <Tag color="red">未设置</Tag>}
          </Descriptions.Item>
          <Descriptions.Item label="创建时间">
            {new Date(dataset.created_at * 1000).toLocaleString('zh-CN')}
          </Descriptions.Item>
          <Descriptions.Item label="索引方式">
            {dataset.indexing_technique === 'high_quality' ? '高质量' : '经济'}
          </Descriptions.Item>
        </Descriptions>
      )}

      <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 16 }}>
        <h3 style={{ margin: 0 }}>文档列表</h3>
        <Space>
          <Input.Search
            placeholder="搜索文档..."
            value={keyword}
            onChange={(e) => setKeyword(e.target.value)}
            onSearch={(v) => { setDocPage(1); fetchDocuments(1, v) }}
            style={{ width: 250 }}
            allowClear
          />
          <Button icon={<ReloadOutlined />} onClick={() => fetchDocuments()}>刷新</Button>
          <Button type="primary" icon={<UploadOutlined />} onClick={() => setUploadOpen(true)}>
            上传文件
          </Button>
        </Space>
      </div>

      <DocumentList
        datasetId={id}
        documents={documents}
        loading={docLoading}
        total={docTotal}
        page={docPage}
        onPageChange={(p) => setDocPage(p)}
        onRefresh={() => fetchDocuments()}
      />

      <UploadModal
        open={uploadOpen}
        onCancel={() => setUploadOpen(false)}
        onSuccess={handleUploadSuccess}
        datasetId={id}
        currentEmbeddingModel={dataset?.embedding_model}
      />
    </div>
  )
}
```

**Step 3: Commit**

```bash
git add frontend/src/pages/DatasetDetail.jsx frontend/src/components/DocumentList.jsx
git commit -m "feat: implement DatasetDetail page with document list and upload modal"
```

---

## Task 14: 作业队列页

**Files:**
- Modify: `frontend/src/pages/JobQueue.jsx`

**Step 1: 实现 frontend/src/pages/JobQueue.jsx**

```jsx
import { useState, useEffect } from 'react'
import { Card, Statistic, Row, Col, Button, message, Tag } from 'antd'
import { ReloadOutlined, CloudUploadOutlined } from '@ant-design/icons'
import { getQueueStatus } from '../api/client'

export default function JobQueue() {
  const [status, setStatus] = useState(null)
  const [loading, setLoading] = useState(false)

  const fetchStatus = async () => {
    setLoading(true)
    try {
      const res = await getQueueStatus()
      setStatus(res.data)
    } catch {
      message.error('获取队列状态失败')
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    fetchStatus()
    const timer = setInterval(fetchStatus, 5000)
    return () => clearInterval(timer)
  }, [])

  return (
    <div style={{ background: '#fff', padding: 24, borderRadius: 8 }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 24 }}>
        <h2 style={{ margin: 0 }}>作业队列</h2>
        <Button icon={<ReloadOutlined />} onClick={fetchStatus} loading={loading}>刷新</Button>
      </div>

      {status?.error ? (
        <Card>
          <Tag color="red">队列连接失败</Tag>
          <p style={{ marginTop: 8 }}>{status.error}</p>
        </Card>
      ) : (
        <Row gutter={16}>
          <Col span={6}>
            <Card>
              <Statistic
                title="队列名称"
                value={status?.queue_name || '-'}
                prefix={<CloudUploadOutlined />}
              />
            </Card>
          </Col>
          <Col span={6}>
            <Card>
              <Statistic title="总消息数" value={status?.messages ?? '-'} />
            </Card>
          </Col>
          <Col span={6}>
            <Card>
              <Statistic title="待处理" value={status?.messages_ready ?? '-'} valueStyle={{ color: status?.messages_ready > 0 ? '#faad14' : '#52c41a' }} />
            </Card>
          </Col>
          <Col span={6}>
            <Card>
              <Statistic title="处理中" value={status?.messages_unacknowledged ?? '-'} valueStyle={{ color: '#1890ff' }} />
            </Card>
          </Col>
        </Row>
      )}

      {status && !status.error && (
        <Row gutter={16} style={{ marginTop: 16 }}>
          <Col span={6}>
            <Card>
              <Statistic title="消费者数量" value={status?.consumers ?? '-'} />
            </Card>
          </Col>
        </Row>
      )}
    </div>
  )
}
```

**Step 2: Commit**

```bash
git add frontend/src/pages/JobQueue.jsx
git commit -m "feat: implement JobQueue page with real-time queue status display"
```

---

## Task 15: 最终整合 + 清理

**Files:**
- Modify: `backend/main.py`（确保所有路由注册完整）
- 清理: 删除 `frontend/src/App.css`

**Step 1: 确认 backend/main.py 最终状态**

```python
from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from backend.config import load_config
from backend.routes.datasets import router as datasets_router
from backend.routes.documents import router as documents_router
from backend.routes.models import router as models_router
from backend.routes.upload import router as upload_router
from backend.routes.jobs import router as jobs_router

app = FastAPI(title="Dify Document Pipeline")

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

app.include_router(datasets_router)
app.include_router(documents_router)
app.include_router(models_router)
app.include_router(upload_router)
app.include_router(jobs_router)


@app.on_event("startup")
async def startup():
    load_config()


@app.get("/api/health")
async def health():
    return {"status": "ok"}
```

**Step 2: 删除不需要的文件**

```bash
rm -f frontend/src/App.css
```

**Step 3: 端到端验证**

终端 1 - 启动后端：
```bash
python -m uvicorn backend.main:app --reload --port 8000
```

终端 2 - 启动 Worker：
```bash
python -m worker.worker
```

终端 3 - 启动前端：
```bash
cd frontend && npm run dev
```

验证：
1. 访问 `http://localhost:3000` 看到知识库列表
2. 创建一个知识库
3. 进入详情页，上传文件（设置优先级）
4. 查看作业队列页面

**Step 4: Final commit**

```bash
git add -A
git commit -m "feat: finalize Dify document pipeline - React + FastAPI + RabbitMQ Worker"
```
