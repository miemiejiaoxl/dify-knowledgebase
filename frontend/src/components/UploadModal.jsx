import { useState, useEffect } from 'react'
import { Modal, Form, Upload, Radio, InputNumber, Input, Select, Card, Row, Col, message } from 'antd'
import { InboxOutlined } from '@ant-design/icons'
import PrioritySelect from './PrioritySelect'
import { listEmbeddingModels, uploadFiles } from '../api/client'

const { Dragger } = Upload

export default function UploadModal({ open, onCancel, onSuccess, datasetId, currentEmbeddingModel }) {
  const [form] = Form.useForm()
  const [fileList, setFileList] = useState([])
  const [loading, setLoading] = useState(false)
  const [models, setModels] = useState([])
  const [segMode, setSegMode] = useState('generic')

  useEffect(() => {
    if (open) {
      loadModels()
      form.setFieldsValue({
        priority: 1,
        indexing_technique: 'high_quality',
        segmentation_mode: 'generic',
        generic_separator: '\\n',
        generic_max_tokens: 500,
        generic_chunk_overlap: 50,
        parent_separator: '\\n',
        parent_max_tokens: 1000,
        subchunk_separator: '\\n',
        subchunk_max_tokens: 200,
        embedding_model: currentEmbeddingModel || undefined,
      })
    }
  }, [open])

  const loadModels = async () => {
    try {
      const res = await listEmbeddingModels()
      const modelList = []
      if (res.data?.data) {
        res.data.data.forEach((provider) => {
          if (provider.models) {
            provider.models.forEach((m) => {
              modelList.push({ label: m.model, value: m.model, provider: provider.provider })
            })
          }
        })
      }
      setModels(modelList)
    } catch {
      message.warning('加载模型列表失败')
    }
  }

  const handleOk = async () => {
    if (fileList.length === 0) {
      message.warning('请选择要上传的文件')
      return
    }
    const values = await form.validateFields()
    setLoading(true)
    try {
      const selectedModel = models.find((m) => m.value === values.embedding_model)
      const uploadConfig = {
        indexing_technique: values.indexing_technique,
        priority: values.priority,
        segmentation_mode: values.segmentation_mode,
        embedding_model: values.embedding_model || '',
        embedding_model_provider: selectedModel?.provider || '',
      }
      if (values.segmentation_mode === 'generic') {
        uploadConfig.generic_settings = {
          separator: values.generic_separator,
          max_tokens: values.generic_max_tokens,
          chunk_overlap: values.generic_chunk_overlap,
        }
      } else {
        uploadConfig.hierarchical_settings = {
          parent_separator: values.parent_separator,
          parent_max_tokens: values.parent_max_tokens,
          subchunk_separator: values.subchunk_separator,
          subchunk_max_tokens: values.subchunk_max_tokens,
        }
      }
      const files = fileList.map((f) => f.originFileObj || f)
      await uploadFiles(datasetId, files, uploadConfig)
      message.success(`${fileList.length} 个文件已提交到上传队列`)
      setFileList([])
      form.resetFields()
      onSuccess?.()
    } catch (e) {
      message.error('上传失败: ' + (e.response?.data?.detail || e.message))
    } finally {
      setLoading(false)
    }
  }

  const uploadProps = {
    multiple: true,
    fileList,
    beforeUpload: () => false,
    onChange: ({ fileList: fl }) => setFileList(fl),
    accept: '.md,.pdf,.docx,.txt,.html,.csv,.xlsx,.json',
  }

  return (
    <Modal
      title="上传文件"
      open={open}
      onOk={handleOk}
      onCancel={() => { setFileList([]); form.resetFields(); onCancel() }}
      confirmLoading={loading}
      okText="上传"
      cancelText="取消"
      width={700}
    >
      <Form form={form} layout="vertical">
        <Form.Item label="选择文件">
          <Dragger {...uploadProps}>
            <p className="ant-upload-drag-icon"><InboxOutlined /></p>
            <p>点击或拖拽文件到此处上传</p>
            <p className="ant-upload-hint">支持 MD, PDF, DOCX, TXT 等格式，可多选</p>
          </Dragger>
        </Form.Item>

        <Form.Item name="priority" label="优先级" rules={[{ required: true }]}>
          <PrioritySelect />
        </Form.Item>

        <Form.Item name="indexing_technique" label="索引方式">
          <Radio.Group>
            <Radio.Button value="high_quality">高质量</Radio.Button>
            <Radio.Button value="economy">经济</Radio.Button>
          </Radio.Group>
        </Form.Item>

        <Form.Item name="segmentation_mode" label="分块模式">
          <Radio.Group onChange={(e) => setSegMode(e.target.value)}>
            <Radio.Button value="generic">通用模式</Radio.Button>
            <Radio.Button value="hierarchical">父子分块</Radio.Button>
          </Radio.Group>
        </Form.Item>

        {segMode === 'generic' ? (
          <Card size="small" title="通用模式设置">
            <Row gutter={16}>
              <Col span={8}>
                <Form.Item name="generic_separator" label="分段标识符">
                  <Input />
                </Form.Item>
              </Col>
              <Col span={8}>
                <Form.Item name="generic_max_tokens" label="分段长度">
                  <InputNumber min={100} max={5000} style={{ width: '100%' }} />
                </Form.Item>
              </Col>
              <Col span={8}>
                <Form.Item name="generic_chunk_overlap" label="分段重叠">
                  <InputNumber min={0} max={500} style={{ width: '100%' }} />
                </Form.Item>
              </Col>
            </Row>
          </Card>
        ) : (
          <Card size="small" title="父子分块设置">
            <Row gutter={16}>
              <Col span={12}>
                <h4>父块设置</h4>
                <Form.Item name="parent_separator" label="分隔符">
                  <Input />
                </Form.Item>
                <Form.Item name="parent_max_tokens" label="分段长度">
                  <InputNumber min={100} max={10000} style={{ width: '100%' }} />
                </Form.Item>
              </Col>
              <Col span={12}>
                <h4>子块设置</h4>
                <Form.Item name="subchunk_separator" label="分隔符">
                  <Input />
                </Form.Item>
                <Form.Item name="subchunk_max_tokens" label="分段长度">
                  <InputNumber min={50} max={5000} style={{ width: '100%' }} />
                </Form.Item>
              </Col>
            </Row>
          </Card>
        )}

        <Form.Item
          name="embedding_model"
          label="嵌入模型"
          rules={[{ required: true, message: '请选择嵌入模型' }]}
        >
          <Select
            placeholder="选择嵌入模型"
            options={models}
            disabled={!!currentEmbeddingModel}
          />
        </Form.Item>
      </Form>
    </Modal>
  )
}
