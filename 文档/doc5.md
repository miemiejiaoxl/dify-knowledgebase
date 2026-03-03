# 获取文档嵌入状态（进度）

> 检索文档批次的索引状态，显示嵌入和处理的进度。

## OpenAPI

```yaml zh/api-reference/openapi_knowledge.json get /datasets/{dataset_id}/documents/{batch}/indexing-status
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
  /datasets/{dataset_id}/documents/{batch}/indexing-status:
    get:
      tags:
        - 文档
      summary: 获取文档嵌入状态（进度）
      description: 检索文档批次的索引状态，显示嵌入和处理的进度。
      operationId: getDocumentIndexingStatus
      parameters:
        - name: dataset_id
          in: path
          required: true
          description: 知识库的 ID。
          schema:
            type: string
            format: uuid
        - name: batch
          in: path
          required: true
          description: 从文档创建端点返回的批次号。
          schema:
            type: string
      responses:
        "200":
          description: 批次中文档的索引状态。
          content:
            application/json:
              schema:
                type: object
                properties:
                  data:
                    type: array
                    items:
                      $ref: "#/components/schemas/IndexingStatus"
components:
  schemas:
    IndexingStatus:
      type: object
      properties:
        id:
          type: string
          format: uuid
        indexing_status:
          type: string
        processing_started_at:
          type: number
          format: float
        parsing_completed_at:
          type: number
          format: float
        cleaning_completed_at:
          type: number
          format: float
        splitting_completed_at:
          type: number
          format: float
        completed_at:
          type: number
          format: float
          nullable: true
        paused_at:
          type: number
          format: float
          nullable: true
        error:
          type: string
          nullable: true
        stopped_at:
          type: number
          format: float
          nullable: true
        completed_segments:
          type: integer
        total_segments:
          type: integer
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
