# 更新知识库

> 更新特定知识库的设置。

## OpenAPI

```yaml zh/api-reference/openapi_knowledge.json patch /datasets/{dataset_id}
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
  /datasets/{dataset_id}:
    patch:
      tags:
        - 数据集
      summary: 更新知识库
      description: 更新特定知识库的设置。
      operationId: updateDataset
      parameters:
        - name: dataset_id
          in: path
          required: true
          description: 知识库的唯一标识符。
          schema:
            type: string
            format: uuid
      requestBody:
        required: true
        content:
          application/json:
            schema:
              $ref: "#/components/schemas/UpdateDatasetRequest"
      responses:
        "200":
          description: 成功更新数据集详情。
          content:
            application/json:
              schema:
                $ref: "#/components/schemas/DatasetDetail"
        "409":
          $ref: "#/components/responses/DatasetNameDuplicate"
components:
  schemas:
    UpdateDatasetRequest:
      type: object
      properties:
        name:
          type: string
          description: 知识库的新名称。
        description:
          type: string
          description: 知识库的新描述。
        indexing_technique:
          type: string
          enum:
            - high_quality
            - economy
        permission:
          type: string
          enum:
            - only_me
            - all_team_members
            - partial_members
        embedding_model_provider:
          type: string
        embedding_model:
          type: string
        retrieval_model:
          $ref: "#/components/schemas/RetrievalModel"
        partial_member_list:
          type: array
          description: "'partial_members' 权限可访问的成员列表。"
          items:
            type: object
            required:
              - user_id
            properties:
              user_id:
                type: string
                description: 成员的用户 ID。
    DatasetDetail:
      allOf:
        - $ref: "#/components/schemas/Dataset"
        - type: object
          properties:
            retrieval_model_dict:
              $ref: "#/components/schemas/RetrievalModel"
            tags:
              type: array
              items:
                type: object
            doc_form:
              type: string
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
