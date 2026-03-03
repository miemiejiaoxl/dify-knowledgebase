# 获取知识库列表

> 检索知识库列表，支持分页和过滤选项。

## OpenAPI

```yaml zh/api-reference/openapi_knowledge.json get /datasets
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
  /datasets:
    get:
      tags:
        - 数据集
      summary: 获取知识库列表
      description: 检索知识库列表，支持分页和过滤选项。
      operationId: listDatasets
      parameters:
        - name: keyword
          in: query
          description: 按名称过滤数据集的搜索关键词。
          schema:
            type: string
        - name: tag_ids
          in: query
          description: 要过滤的标签 ID 列表。数据集必须具有所有指定的标签。
          schema:
            type: array
            items:
              type: string
          style: form
          explode: false
        - name: page
          in: query
          description: 分页的页码。
          schema:
            type: integer
            default: 1
        - name: limit
          in: query
          description: 每页返回的项目数。
          schema:
            type: integer
            default: 20
            minimum: 1
            maximum: 100
        - name: include_all
          in: query
          description: 是否包含所有数据集。这仅对工作区所有者有效。
          schema:
            type: boolean
            default: false
      responses:
        "200":
          description: 数据集的分页列表。
          content:
            application/json:
              schema:
                $ref: "#/components/schemas/DatasetListResponse"
components:
  schemas:
    DatasetListResponse:
      type: object
      properties:
        data:
          type: array
          items:
            $ref: "#/components/schemas/Dataset"
        has_more:
          type: boolean
        limit:
          type: integer
        total:
          type: integer
        page:
          type: integer
    Dataset:
      type: object
      properties:
        id:
          type: string
          format: uuid
        name:
          type: string
        description:
          type: string
          nullable: true
        provider:
          type: string
        permission:
          type: string
        data_source_type:
          type: string
          nullable: true
        indexing_technique:
          type: string
          nullable: true
        app_count:
          type: integer
        document_count:
          type: integer
        word_count:
          type: integer
        created_by:
          type: string
          format: uuid
        created_at:
          type: integer
          format: int64
        updated_by:
          type: string
          format: uuid
        updated_at:
          type: integer
          format: int64
        embedding_model:
          type: string
          nullable: true
        embedding_model_provider:
          type: string
          nullable: true
        embedding_available:
          type: boolean
          nullable: true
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
