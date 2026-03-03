# Dify 文档处理管道设计方案

> 日期：2026-03-03

## 1. 目标

构建一个文档处理管道，用于将本地文件按优先级批量上传到 Dify 知识库。使用 React 重构现有前端页面，增加作业优先级功能，使用 RabbitMQ 做作业级别的优先级调度。

## 2. 整体架构

```
┌──────────────┐     ┌──────────────┐     ┌──────────────┐     ┌──────────┐
│  React 前端   │────▶│ Python 后端   │────▶│  RabbitMQ    │────▶│  Worker  │
│  (Vite)      │     │ (FastAPI)    │     │  优先级队列    │     │ (Python) │
└──────────────┘     └──────────────┘     └──────────────┘     └──────────┘
                           │                                        │
                           │  代理 Dify API（列表/详情/删除）           │ 调用 Dify 上传 API
                           ▼                                        ▼
                     ┌──────────────┐                         ┌──────────────┐
                     │   Dify API   │◀────────────────────────│   Dify API   │
                     └──────────────┘                         └──────────────┘
```

### 数据流

1. 用户在 React 前端选择文件、配置分块策略、设置优先级（0-3）
2. 前端将文件和配置 POST 到 Python 后端
3. 后端将文件存到本地临时目录（`uploads/`），发一条带优先级的消息到 RabbitMQ
4. Worker 从队列消费（RabbitMQ 自动按优先级排序，高优先级先出）
5. Worker 调用 Dify `create-by-file` API 上传文件
6. 知识库管理操作（列表/创建/删除/详情）由后端代理 Dify API

## 3. Python 后端 (FastAPI)

### 3.1 API 接口

| 接口 | 方法 | 说明 |
|------|------|------|
| `/api/datasets` | GET | 代理 Dify 获取知识库列表 |
| `/api/datasets` | POST | 代理 Dify 创建知识库 |
| `/api/datasets/{id}` | GET | 代理 Dify 获取知识库详情 |
| `/api/datasets/{id}` | PATCH | 代理 Dify 更新知识库 |
| `/api/datasets/{id}` | DELETE | 代理 Dify 删除知识库 |
| `/api/datasets/{id}/documents` | GET | 代理 Dify 获取文档列表 |
| `/api/datasets/{id}/documents/{doc_id}` | DELETE | 代理 Dify 删除文档 |
| `/api/datasets/{id}/upload` | POST | 接收文件 + 分块配置 + 优先级，存文件到本地，发消息到 RabbitMQ |
| `/api/jobs` | GET | 查询当前队列中的作业状态 |
| `/api/models/embedding` | GET | 代理 Dify 获取嵌入模型列表 |

### 3.2 上传接口详细设计

**请求格式**：`multipart/form-data`

```
files: [file1, file2, ...]        # 多文件上传
config: JSON string {
  "indexing_technique": "high_quality",   # "high_quality" 或 "economy"
  "priority": 2,                          # 0-3，3 最高
  "segmentation_mode": "generic",         # "generic" 或 "hierarchical"
  "generic_settings": {                   # 通用模式配置
    "separator": "\n",
    "max_tokens": 500,
    "chunk_overlap": 50
  },
  "hierarchical_settings": {              # 父子分块模式配置
    "parent_separator": "\n",
    "parent_max_tokens": 1000,
    "subchunk_separator": "\n",
    "subchunk_max_tokens": 200
  },
  "embedding_model": "model-name",
  "embedding_model_provider": "provider-name"
}
```

**处理流程**：

1. 接收文件，生成 job_id (UUID)
2. 将文件保存到 `uploads/{job_id}/` 目录
3. 为每个文件构建一条 RabbitMQ 消息
4. 发送消息到队列，设置消息优先级
5. 返回 job_id 列表给前端

### 3.3 技术栈

- `fastapi` + `uvicorn`：HTTP 服务
- `pika`：RabbitMQ 客户端
- `httpx`：异步 HTTP 客户端（代理 Dify API）
- `pyyaml`：读取配置
- `python-multipart`：处理文件上传

## 4. Worker (RabbitMQ 消费者)

### 4.1 消息格式

```json
{
  "job_id": "uuid",
  "dataset_id": "dataset-uuid",
  "file_path": "./uploads/uuid/filename.pdf",
  "original_filename": "report.pdf",
  "indexing_technique": "high_quality",
  "process_rule": {
    "mode": "custom",
    "rules": {
      "pre_processing_rules": [
        { "id": "remove_extra_spaces", "enabled": true },
        { "id": "remove_urls_emails", "enabled": false }
      ],
      "segmentation": {
        "separator": "\n",
        "max_tokens": 500,
        "chunk_overlap": 50
      }
    }
  },
  "embedding_model": "model-name",
  "embedding_model_provider": "provider-name",
  "created_at": "2026-03-03T10:00:00Z"
}
```

对于父子分块（hierarchical）模式，`process_rule` 变为：

```json
{
  "mode": "hierarchical",
  "rules": {
    "pre_processing_rules": [...],
    "segmentation": {
      "separator": "\n",
      "max_tokens": 1000
    },
    "parent_mode": "paragraph",
    "subchunk_segmentation": {
      "separator": "\n",
      "max_tokens": 200
    }
  }
}
```

### 4.2 处理逻辑

1. 从 `dify_job_queue` 队列消费消息（RabbitMQ 按优先级自动排序）
2. 读取本地文件
3. 构建 `multipart/form-data` 请求体
4. 调用 Dify `POST /datasets/{dataset_id}/document/create_by_file`
5. 成功：删除本地临时文件，ack 消息
6. 失败：重试最多 3 次（使用指数退避），3 次失败后记录错误日志，ack 消息（避免无限重试）

### 4.3 运行方式

独立 Python 进程：`python worker/worker.py`

## 5. React 前端

### 5.1 技术栈

- Vite + React
- Ant Design（中文 UI 组件库）
- React Router（路由）
- Axios（HTTP 请求）

### 5.2 页面结构

```
src/
├── App.jsx                    # 路由配置
├── api/
│   └── client.js              # Axios 封装（指向 Python 后端）
├── pages/
│   ├── DatasetList.jsx        # 知识库列表页（替代 index.html）
│   ├── DatasetDetail.jsx      # 知识库详情页（替代 dataset-detail.html）
│   └── JobQueue.jsx           # 作业队列页（新增）
├── components/
│   ├── CreateDatasetModal.jsx # 创建知识库弹窗
│   ├── UploadModal.jsx        # 文件上传弹窗（核心组件）
│   ├── DocumentList.jsx       # 文档列表组件
│   └── PrioritySelect.jsx    # 优先级选择器
└── config.js                  # 配置
```

### 5.3 页面功能

#### 知识库列表页（DatasetList）

替代现有 `index.html`，功能：
- 表格展示知识库列表（名称、描述、文档数量、字数、创建时间、状态）
- 创建知识库弹窗
- 删除知识库（带确认）
- 点击进入详情页
- 分页

#### 知识库详情页（DatasetDetail）

替代现有 `dataset-detail.html`，功能：
- 知识库基本信息展示
- 文件上传弹窗（核心改动，增加优先级）
- 文档列表（带状态过滤和搜索）
- 删除文档
- 分页

#### 上传弹窗（UploadModal）

核心组件，包含：
- 文件选择（支持多文件，拖拽上传）
- **优先级选择器**：0-低 / 1-中 / 2-高 / 3-紧急
- 分块模式切换：通用模式 ↔ 父子分块
  - 通用模式：分隔符、分段长度、分段重叠
  - 父子分块：父块分隔符/长度 + 子块分隔符/长度
- 索引方式：高质量 / 经济
- 嵌入模型选择
- 上传进度显示

#### 作业队列页（JobQueue，新增）

展示当前 RabbitMQ 队列中的作业：
- 作业 ID、文件名、目标知识库、优先级、提交时间、状态

## 6. 项目目录结构

```
dify/
├── config.yaml                  # 统一配置
├── backend/
│   ├── main.py                  # FastAPI 入口
│   ├── config.py                # 读取 config.yaml
│   ├── routes/
│   │   ├── datasets.py          # 知识库代理路由
│   │   ├── documents.py         # 文档代理路由
│   │   ├── upload.py            # 上传 + 发送 RabbitMQ 消息
│   │   ├── jobs.py              # 作业状态查询
│   │   └── models.py            # 嵌入模型代理路由
│   ├── mq/
│   │   └── producer.py          # RabbitMQ 生产者封装
│   └── requirements.txt
├── worker/
│   ├── worker.py                # RabbitMQ 消费者 + Dify 上传
│   └── requirements.txt
├── frontend/
│   ├── package.json
│   ├── vite.config.js
│   └── src/
│       └── ...
├── 数据集/                       # 保留现有 API 文档
├── 文档/                         # 保留现有 API 文档
└── uploads/                     # 临时文件存储目录（.gitignore）
```

## 7. 配置文件

扩展现有 `config.yaml`：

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

## 8. 依赖清单

### 后端 (backend/requirements.txt)

```
fastapi
uvicorn
pika
pyyaml
httpx
python-multipart
```

### Worker (worker/requirements.txt)

```
pika
pyyaml
httpx
```

### 前端 (frontend/package.json)

```
react
react-dom
react-router-dom
antd
axios
```

## 9. 支持的文件类型

- Markdown (.md)
- PDF (.pdf)
- Word (.docx)
- 纯文本 (.txt)
- 其他 Dify 支持的格式
