# 创建空知识库

> 使用指定配置创建一个新的空知识库（数据集）。

## OpenAPI

```yaml zh/api-reference/openapi_knowledge.json post /datasets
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
    post:
      tags:
        - 数据集
      summary: 创建空知识库
      description: 使用指定配置创建一个新的空知识库（数据集）。
      operationId: createDataset
      requestBody:
        required: true
        content:
          application/json:
            schema:
              $ref: "#/components/schemas/CreateDatasetRequest"
      responses:
        "200":
          description: 成功创建数据集。
          content:
            application/json:
              schema:
                $ref: "#/components/schemas/Dataset"
        "409":
          $ref: "#/components/responses/DatasetNameDuplicate"
components:
  schemas:
    CreateDatasetRequest:
      type: object
      required:
        - name
      properties:
        name:
          type: string
          description: 知识库的名称。
        description:
          type: string
          description: 知识库的描述（可选）。
        indexing_technique:
          type: string
          description: 要使用的索引技术。
          enum:
            - high_quality
            - economy
        permission:
          type: string
          description: 知识库的访问权限。
          enum:
            - only_me
            - all_team_members
            - partial_members
        provider:
          type: string
          description: 知识库的提供商。
          enum:
            - vendor
            - external
        external_knowledge_api_id:
          type: string
          description: 外部知识 API 的 ID（如果提供商是 'external'）。
        external_knowledge_id:
          type: string
          description: 外部知识的 ID（如果提供商是 'external'）。
        embedding_model:
          type: string
          description: 嵌入模型的名称。
        embedding_model_provider:
          type: string
          description: 嵌入模型的提供商。
        retrieval_model:
          $ref: "#/components/schemas/RetrievalModel"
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
    RetrievalModel:
      type: object
      properties:
        search_method:
          type: string
          description: 用于检索的搜索方法。
          enum:
            - hybrid_search
            - semantic_search
            - full_text_search
            - keyword_search
        reranking_enable:
          type: boolean
          description: 是否启用重新排序模型以改善搜索结果。
        reranking_mode:
          type: object
          description: 重新排序模型的配置。
          properties:
            reranking_provider_name:
              type: string
              description: 重新排序模型的提供商。
            reranking_model_name:
              type: string
              description: 重新排序模型的名称。
          nullable: true
        top_k:
          type: integer
          description: 返回的顶部匹配结果数量。
        score_threshold_enabled:
          type: boolean
          description: 是否应用分数阈值来过滤结果。
        score_threshold:
          type: number
          format: float
          description: 结果包含的最低分数。
          nullable: true
        weights:
          type: number
          format: float
          description: 混合搜索模式中语义搜索的权重。
          nullable: true
    ErrorResponse:
      type: object
      properties:
        code:
          type: string
          description: 机器可读的错误代码。
        message:
          type: string
          description: 人类可读的错误消息。
        status:
          type: integer
          description: HTTP 状态码。
      example:
        code: no_file_uploaded
        message: 请上传你的文件。
        status: 400
  responses:
    DatasetNameDuplicate:
      description: 数据集名称已存在。
      content:
        application/json:
          schema:
            $ref: "#/components/schemas/ErrorResponse"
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
