# KnowledgeHub - Dify 文档处理管道

一个基于 Dify 的文档处理系统，支持批量上传、优先级队列、多分块模式，并提供大数据大屏风格的监控界面。

## 架构概览

```
┌─────────────────┐     ┌─────────────────┐     ┌─────────────────┐
│   Frontend      │────▶│    Backend      │────▶│   RabbitMQ      │
│   (React)       │     │   (FastAPI)     │     │   (消息队列)     │
└─────────────────┘     └─────────────────┘     └────────┬────────┘
                                                         │
                                                         ▼
                                                ┌─────────────────┐
                                                │     Worker      │
                                                │   (Consumer)    │
                                                └────────┬────────┘
                                                         │
                                                         ▼
                                                ┌─────────────────┐
                                                │   Dify API      │
                                                │  (知识库服务)    │
                                                └─────────────────┘
```

## 功能特性

- **批量上传**: 支持一次上传 1000+ 文件，分批处理，进度实时显示
- **优先级队列**: 高/中/低三级优先级，紧急任务优先处理
- **多分块模式**: 通用模式 / 父子分块模式，灵活配置
- **队列监控**: 大数据大屏风格，实时展示队列状态、吞吐量、消费者信息
- **环境变量配置**: 敏感信息通过 `.env` 管理，安全便捷

---

## 环境要求

- Python 3.10+
- Node.js 20.19+ (推荐 22+)
- RabbitMQ 3.x (需启用 Management Plugin)
- Dify (自部署或云端)

---

## 部署指南

### 1. Dify 部署

Dify 是开源的 LLM 应用开发平台，提供知识库管理功能。

#### Docker 部署（推荐）

```bash
# 克隆 Dify 仓库
git clone https://github.com/langgenius/dify.git
cd dify/docker

# 复制环境变量
cp .env.example .env

# 启动服务
docker compose up -d

# 访问 http://localhost 即可使用
```

#### 获取 API Key

1. 登录 Dify 控制台
2. 进入「知识库」页面
3. 创建或选择一个知识库
4. 点击「设置」→「API」获取 Dataset API Key

#### 配置嵌入模型

在 Dify「设置」→「模型供应商」中配置嵌入模型（如 OpenAI、Azure、本地模型等）。

---

### 2. RabbitMQ 部署

RabbitMQ 用于任务队列，支持优先级调度。

#### Docker 部署（推荐）

```bash
# 启动 RabbitMQ（含 Management UI）
docker run -d --name rabbitmq \
  -p 5672:5672 \
  -p 15672:15672 \
  -e RABBITMQ_DEFAULT_USER=user \
  -e RABBITMQ_DEFAULT_PASS=root \
  rabbitmq:3-management

# 访问 Management UI: http://localhost:15672
# 用户名: user, 密码: root
```

#### 验证

```bash
# 检查服务状态
curl http://localhost:15672/api/overview -u user:root
```

---

### 3. 后端部署

#### 安装依赖

```bash
cd backend
pip install -r requirements.txt
```

#### 配置环境变量

在项目根目录创建 `.env` 文件：

```bash
# 复制模板
cp .env.example .env

# 编辑配置
vim .env
```

`.env` 配置说明：

```env
# RabbitMQ 配置
RABBITMQ_URL=amqp://user:root@localhost:5672/
RABBITMQ_QUEUE_NAME=dify_job_queue
RABBITMQ_MAX_PRIORITY=3

# Dify API 配置
DIFY_API_BASE_URL=http://your-dify-host/v1
DIFY_API_KEY=dataset-your-api-key

# 服务配置
SERVER_HOST=0.0.0.0
SERVER_PORT=8000
UPLOAD_DIR=./uploads
```

#### 启动服务

```bash
# 开发模式
python -m uvicorn backend.main:app --host 0.0.0.0 --port 8000 --reload

# 生产模式
python -m uvicorn backend.main:app --host 0.0.0.0 --port 8000 --workers 4
```

---

### 4. Worker 部署

Worker 从 RabbitMQ 消费任务并调用 Dify API 上传文档。

#### 安装依赖

```bash
cd worker
pip install -r requirements.txt
```

#### 启动 Worker

```bash
# 确保 .env 文件已配置
python -m worker.worker
```

#### 多 Worker 实例

可启动多个 Worker 实例以提高并发处理能力：

```bash
# 终端 1
python -m worker.worker

# 终端 2
python -m worker.worker
```

---

### 5. 前端部署

#### 安装依赖

```bash
cd frontend
npm install
```

#### 开发模式

```bash
npm run dev
# 访问 http://localhost:3000
```

#### 生产构建

```bash
# 构建
npm run build

# 预览构建结果
npm run preview

# 或使用 nginx 托管 dist 目录
```

#### Nginx 配置示例

```nginx
server {
    listen 80;
    server_name your-domain.com;

    root /path/to/dist;
    index index.html;

    location / {
        try_files $uri $uri/ /index.html;
    }

    location /api {
        proxy_pass http://localhost:8000;
        proxy_set_header Host $host;
        proxy_set_header X-Real-IP $remote_addr;
    }
}
```

---

## 项目结构

```
dify/
├── backend/                 # FastAPI 后端
│   ├── config.py           # 配置加载（支持 .env）
│   ├── main.py             # 应用入口
│   ├── routes/             # API 路由
│   │   ├── datasets.py     # 知识库 CRUD
│   │   ├── documents.py    # 文档管理
│   │   ├── upload.py       # 文件上传
│   │   ├── jobs.py         # 队列状态
│   │   └── models.py       # 嵌入模型列表
│   ├── mq/                  # 消息队列
│   │   └── producer.py     # RabbitMQ 生产者
│   └── requirements.txt
│
├── worker/                  # 消费者进程
│   ├── worker.py           # RabbitMQ 消费者 + Dify 上传
│   └── requirements.txt
│
├── frontend/                # React 前端
│   ├── src/
│   │   ├── pages/          # 页面组件
│   │   │   ├── DatasetList.jsx   # 知识库列表
│   │   │   ├── DatasetDetail.jsx # 知识库详情
│   │   │   └── JobQueue.jsx      # 队列监控
│   │   ├── components/     # 公共组件
│   │   │   └── UploadModal.jsx   # 上传弹窗
│   │   ├── api/            # API 客户端
│   │   └── index.css       # 全局样式（大数据大屏风格）
│   ├── vite.config.js
│   └── package.json
│
├── .env                     # 环境变量（敏感，不提交）
├── .env.example             # 环境变量模板
├── config.yaml              # 降级配置（可选）
└── README.md
```

---

## API 接口

| 方法 | 路径 | 说明 |
|------|------|------|
| GET | `/api/datasets` | 获取知识库列表 |
| POST | `/api/datasets` | 创建知识库 |
| GET | `/api/datasets/{id}` | 获取知识库详情 |
| DELETE | `/api/datasets/{id}` | 删除知识库 |
| GET | `/api/datasets/{id}/documents` | 获取文档列表 |
| DELETE | `/api/datasets/{id}/documents/{doc_id}` | 删除文档 |
| POST | `/api/datasets/{id}/upload` | 上传文件 |
| GET | `/api/jobs` | 获取队列状态 |
| GET | `/api/models/embedding` | 获取嵌入模型列表 |
| GET | `/api/health` | 健康检查 |

---

## 配置密钥

### 方式一：.env 文件（推荐）

在项目根目录创建 `.env` 文件：

```env
RABBITMQ_URL=amqp://user:root@localhost:5672/
DIFY_API_BASE_URL=http://192.168.1.100/v1
DIFY_API_KEY=dataset-ru6CLza4dlhGo7DBu4hAEn6H
```

### 方式二：config.yaml（降级方案）

如果没有 `.env` 文件，系统会从 `config.yaml` 读取：

```yaml
rabbitmq:
  url: amqp://user:root@localhost:5672/
  queue_name: dify_job_queue
  max_priority: 3

dify:
  api_base_url: http://192.168.1.100/v1
  api_key: dataset-ru6CLza4dlhGo7DBu4hAEn6H
```

> ⚠️ **注意**: 包含敏感信息的文件（如 `.env`、`config.yaml`）请勿提交到版本控制。`.gitignore` 已配置排除。

---

## 常见问题

### 1. 上传大文件超时

后端已实现流式写入，前端分批上传（每批 20 文件）。如仍超时，可调整：

- `frontend/src/api/client.js` 中的 `timeout` 参数
- Nginx/反向代理的 `client_max_body_size` 和 `proxy_read_timeout`

### 2. Worker 无法连接 RabbitMQ

检查：
- RabbitMQ 是否正常运行：`curl http://localhost:15672/api/overview -u user:root`
- `.env` 中的 `RABBITMQ_URL` 是否正确
- 防火墙是否放行 5672 端口

### 3. 队列页面显示 OFFLINE

检查：
- RabbitMQ Management Plugin 是否启用
- `.env` 中的 RabbitMQ 用户名密码是否正确

### 4. 上传后文档显示为"通用模式"而非"父子分块"

Dify 知识库的 `doc_form` 在第一个文档上传时确定，之后不可修改。如需使用父子分块，请：

1. 创建新的知识库
2. 首次上传时选择"父子分块"模式

---

## License

MIT
