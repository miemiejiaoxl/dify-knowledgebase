# 用文本更新文档

> 使用文本更新现有文档的内容或设置。

## OpenAPI

```yaml zh/api-reference/openapi_knowledge.json post /datasets/{dataset_id}/documents/{document_id}/update-by-text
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
  /datasets/{dataset_id}/documents/{document_id}/update-by-text:
    post:
      tags:
        - 文档
      summary: 用文本更新文档
      description: 使用文本更新现有文档的内容或设置。
      operationId: updateDocumentByText
      parameters:
        - name: dataset_id
          in: path
          required: true
          description: 包含文档的知识库 ID。
          schema:
            type: string
            format: uuid
        - name: document_id
          in: path
          required: true
          description: 要更新的文档 ID。
          schema:
            type: string
            format: uuid
      requestBody:
        required: true
        content:
          application/json:
            schema:
              $ref: "#/components/schemas/UpdateDocumentByTextRequest"
      responses:
        "200":
          description: 文档更新成功。
          content:
            application/json:
              schema:
                $ref: "#/components/schemas/DocumentCreationResponse"
components:
  schemas:
    UpdateDocumentByTextRequest:
      type: object
      properties:
        name:
          type: string
          description: 文档的新名称（可选）。
        text:
          type: string
          description: 文档的新文本内容（可选）。
        process_rule:
          $ref: "#/components/schemas/ProcessRule"
    DocumentCreationResponse:
      type: object
      properties:
        document:
          $ref: "#/components/schemas/Document"
        batch:
          type: string
          description: 用于跟踪索引进度的批次标识符。
    ProcessRule:
      type: object
      description: 用于处理文档的规则集，包括清理和分割。
      properties:
        mode:
          type: string
          description: 处理模式：automatic、custom 或 hierarchical。
          enum:
            - automatic
            - custom
            - hierarchical
        rules:
          type: object
          description: 要应用的特定规则，当模式为 'custom' 或 'hierarchical' 时使用。
          properties:
            pre_processing_rules:
              type: array
              items:
                $ref: "#/components/schemas/PreprocessingRule"
            segmentation:
              $ref: "#/components/schemas/SegmentationRule"
            parent_mode:
              type: string
              description: 分层模式中父块的检索模式。
              enum:
                - full-doc
                - paragraph
            subchunk_segmentation:
              $ref: "#/components/schemas/SubChunkSegmentationRule"
          nullable: true
    Document:
      type: object
      properties:
        id:
          type: string
          format: uuid
        position:
          type: integer
        data_source_type:
          type: string
        data_source_info:
          type: object
          nullable: true
        dataset_process_rule_id:
          type: string
          format: uuid
          nullable: true
        name:
          type: string
        created_from:
          type: string
        created_by:
          type: string
          format: uuid
        created_at:
          type: integer
          format: int64
        tokens:
          type: integer
        indexing_status:
          type: string
        error:
          type: string
          nullable: true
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
        archived:
          type: boolean
        display_status:
          type: string
        word_count:
          type: integer
        hit_count:
          type: integer
        doc_form:
          type: string
    PreprocessingRule:
      type: object
      description: 文档内容预处理规则。
      properties:
        id:
          type: string
          description: 预处理规则的唯一标识符。
          enum:
            - remove_extra_spaces
            - remove_urls_emails
        enabled:
          type: boolean
          description: 此规则是否启用。
    SegmentationRule:
      type: object
      description: 将文档内容分割成块的规则。
      properties:
        separator:
          type: string
          description: 用于分离段落的自定义分隔符。
        max_tokens:
          type: integer
          description: 单个段落中允许的最大令牌数。
    SubChunkSegmentationRule:
      type: object
      description: 将父块分割为较小子块的规则（用于分层模式）。
      properties:
        separator:
          type: string
          description: 子块的分隔符。
        max_tokens:
          type: integer
          description: 子块的最大令牌长度。
        chunk_overlap:
          type: integer
          description: 相邻子块之间的重叠令牌数。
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
