import { useState, useEffect } from 'react'
import { Form, Input, Button, Tag, Descriptions, message, Divider } from 'antd'
import { SaveOutlined, SettingOutlined } from '@ant-design/icons'
import { updateDataset, listEmbeddingModels } from '../api/client'

export default function DatasetSettings({ dataset, onUpdate }) {
  const [form] = Form.useForm()
  const [loading, setLoading] = useState(false)
  const [models, setModels] = useState([])

  useEffect(() => {
    if (dataset) {
      form.setFieldsValue({
        name: dataset.name,
        description: dataset.description || '',
      })
    }
    loadModels()
  }, [dataset])

  const loadModels = async () => {
    try {
      const res = await listEmbeddingModels()
      const list = []
      if (res.data?.data) {
        res.data.data.forEach((provider) => {
          if (provider.models) {
            provider.models.forEach((m) => {
              list.push({ label: m.model, value: m.model, provider: provider.provider })
            })
          }
        })
      }
      setModels(list)
    } catch {
      // ignore
    }
  }

  const handleSave = async () => {
    const values = await form.validateFields()
    setLoading(true)
    try {
      await updateDataset(dataset.id, values)
      message.success('知识库设置已保存')
      onUpdate?.()
    } catch {
      message.error('保存失败')
    } finally {
      setLoading(false)
    }
  }

  return (
    <div>
      <div className="title-bar" style={{ marginBottom: 24 }}>
        <div>
          <h3 className="page-title" style={{ fontSize: 20 }}>知识库设置</h3>
          <div className="page-subtitle">Dataset Configuration</div>
        </div>
      </div>

      <Descriptions bordered column={2} size="small" style={{ marginBottom: 24 }}>
        <Descriptions.Item label="知识库 ID">
          <code style={{
            fontSize: 12, color: '#00d4ff', fontFamily: 'monospace',
            background: 'rgba(0,212,255,0.06)', padding: '2px 8px', borderRadius: 2,
          }}>
            {dataset.id}
          </code>
        </Descriptions.Item>
        <Descriptions.Item label="创建时间">
          <span style={{ fontFamily: 'monospace', fontSize: 13 }}>
            {new Date(dataset.created_at * 1000).toLocaleString('zh-CN')}
          </span>
        </Descriptions.Item>
        <Descriptions.Item label="嵌入模型">
          {dataset.embedding_model
            ? <Tag color="cyan" style={{ borderRadius: 2 }}>{dataset.embedding_model}</Tag>
            : <span style={{ color: '#3d6a8e', fontSize: 12 }}>未设置</span>}
        </Descriptions.Item>
        <Descriptions.Item label="索引方式">
          {dataset.indexing_technique === 'high_quality'
            ? <Tag color="blue" style={{ borderRadius: 2 }}>高质量</Tag>
            : dataset.indexing_technique === 'economy'
              ? <Tag color="orange" style={{ borderRadius: 2 }}>经济</Tag>
              : <span style={{ color: '#3d6a8e', fontSize: 12 }}>未设置</span>}
        </Descriptions.Item>
        <Descriptions.Item label="文档数量">
          <span style={{ color: '#00d4ff', fontWeight: 700, fontFamily: 'monospace' }}>{dataset.document_count || 0}</span>
        </Descriptions.Item>
        <Descriptions.Item label="字数">
          <span style={{ fontFamily: 'monospace' }}>{(dataset.word_count || 0).toLocaleString()}</span>
        </Descriptions.Item>
      </Descriptions>

      <Divider />

      <Form form={form} layout="vertical" style={{ maxWidth: 500 }}>
        <Form.Item
          name="name"
          label="知识库名称"
          rules={[{ required: true, message: '请输入知识库名称' }]}
        >
          <Input />
        </Form.Item>
        <Form.Item name="description" label="描述">
          <Input.TextArea rows={3} />
        </Form.Item>
        <Form.Item>
          <Button type="primary" icon={<SaveOutlined />} onClick={handleSave} loading={loading}>
            保存
          </Button>
        </Form.Item>
      </Form>
    </div>
  )
}
