# 删除文档

> 从知识库中删除特定文档。

## OpenAPI

```yaml zh/api-reference/openapi_knowledge.json delete /datasets/{dataset_id}/documents/{document_id}
openapi: 3.0.1
info:
  title: 知识库 API
  description: 用于管理知识库（数据集）、文档和段落的 API，包括创建、检索和配置功能。
  version: 1.0.0
servers:
  - url: "{apiBaseUrl}"
    description: 知识库 API 的基础 URL。
    variables:
      apiBaseUrl:
        default: https://api.dify.ai/v1
        description: API 的实际基础 URL
security:
  - ApiKeyAuth: []
tags:
  - name: 数据集
    description: 与管理知识库（数据集）相关的操作。
  - name: 文档
    description: 用于在数据集中创建、更新和管理文档的操作。
  - name: 文档块
    description: 用于管理文档块（段落）的操作。
  - name: 元数据和标签
    description: 用于管理数据集标签和元数据的操作。
  - name: 模型
    description: 用于检索可用模型的操作。
paths:
  /datasets/{dataset_id}/documents/{document_id}:
    delete:
      tags:
        - 文档
      summary: 删除文档
      description: 从知识库中删除特定文档。
      operationId: deleteDocument
      parameters:
        - name: dataset_id
          in: path
          required: true
          description: 知识库的 ID。
          schema:
            type: string
            format: uuid
        - name: document_id
          in: path
          required: true
          description: 要删除的文档 ID。
          schema:
            type: string
            format: uuid
      responses:
        "204":
          description: 成功删除文档。
components:
  securitySchemes:
    ApiKeyAuth:
      type: http
      scheme: bearer
      bearerFormat: API_KEY
      description: >-
        API-Key 鉴权。所有 API 请求都应在 `Authorization` HTTP Header 中包含你的 API-Key，格式为
        `Bearer {API_KEY}`。**强烈建议开发者把 API-Key 放在后端存储，而非分享或者放在客户端存储，以免 API-Key
        泄露，导致财产损失。**
```

---

> To find navigation and other pages in this documentation, fetch the llms.txt file at: https://docs.dify.ai/llms.txt
