# 从知识库检索块 / 测试检索

> 对知识库执行搜索查询以检索最相关的块（段落）。此端点可用于生产检索和测试检索。

## OpenAPI

```yaml zh/api-reference/openapi_knowledge.json post /datasets/{dataset_id}/retrieve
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
  /datasets/{dataset_id}/retrieve:
    post:
      tags:
        - 数据集
      summary: 从知识库检索块 / 测试检索
      description: 对知识库执行搜索查询以检索最相关的块（段落）。此端点可用于生产检索和测试检索。
      operationId: retrieveSegments
      parameters:
        - name: dataset_id
          in: path
          required: true
          description: 要检索的知识库 ID。
          schema:
            type: string
            format: uuid
      requestBody:
        required: true
        content:
          application/json:
            schema:
              $ref: "#/components/schemas/RetrieveRequest"
      responses:
        "200":
          description: 与查询匹配的检索段落列表。
          content:
            application/json:
              schema:
                $ref: "#/components/schemas/RetrieveResponse"
components:
  schemas:
    RetrieveRequest:
      type: object
      required:
        - query
      properties:
        query:
          type: string
          description: 搜索查询字符串。
        retrieval_model:
          allOf:
            - $ref: "#/components/schemas/RetrievalModel"
            - type: object
              properties:
                metadata_filtering_conditions:
                  type: object
                  description: 基于元数据过滤结果的条件。
                  properties:
                    logical_operator:
                      type: string
                      enum:
                        - and
                        - or
                    conditions:
                      type: array
                      items:
                        type: object
                        properties:
                          name:
                            type: string
                            description: 元数据字段的名称。
                          comparison_operator:
                            type: string
                            description: 比较的运算符。
                          value:
                            oneOf:
                              - type: string
                              - type: number
                            nullable: true
                            description: 要比较的值。
    RetrieveResponse:
      type: object
      properties:
        query:
          type: object
          properties:
            content:
              type: string
        records:
          type: array
          items:
            $ref: "#/components/schemas/RetrievedSegment"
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
    RetrievedSegment:
      type: object
      properties:
        segment:
          allOf:
            - $ref: "#/components/schemas/Segment"
            - type: object
              properties:
                document:
                  type: object
                  properties:
                    id:
                      type: string
                      format: uuid
                    data_source_type:
                      type: string
                    name:
                      type: string
        score:
          type: number
          format: float
    Segment:
      type: object
      properties:
        id:
          type: string
          format: uuid
        position:
          type: integer
        document_id:
          type: string
          format: uuid
        content:
          type: string
        answer:
          type: string
          nullable: true
        word_count:
          type: integer
        tokens:
          type: integer
        keywords:
          type: array
          items:
            type: string
        index_node_id:
          type: string
        index_node_hash:
          type: string
        hit_count:
          type: integer
        enabled:
          type: boolean
        disabled_at:
          type: integer
          format: int64
          nullable: true
        disabled_by:
          type: string
          format: uuid
          nullable: true
        status:
          type: string
        created_by:
          type: string
          format: uuid
        created_at:
          type: integer
          format: int64
        indexing_at:
          type: integer
          format: int64
        completed_at:
          type: integer
          format: int64
        error:
          type: string
          nullable: true
        stopped_at:
          type: integer
          format: int64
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
