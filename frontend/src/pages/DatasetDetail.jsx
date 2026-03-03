import { useState, useEffect, useCallback } from 'react'
import { useParams, useNavigate } from 'react-router-dom'
import { Button, Space, Descriptions, Tag, message, Input } from 'antd'
import { ArrowLeftOutlined, UploadOutlined, ReloadOutlined } from '@ant-design/icons'
import { getDataset, listDocuments } from '../api/client'
import DocumentList from '../components/DocumentList'
import UploadModal from '../components/UploadModal'

export default function DatasetDetail() {
  const { id } = useParams()
  const navigate = useNavigate()
  const [dataset, setDataset] = useState(null)
  const [documents, setDocuments] = useState([])
  const [docLoading, setDocLoading] = useState(false)
  const [docTotal, setDocTotal] = useState(0)
  const [docPage, setDocPage] = useState(1)
  const [uploadOpen, setUploadOpen] = useState(false)
  const [keyword, setKeyword] = useState('')

  const fetchDataset = async () => {
    try {
      const res = await getDataset(id)
      setDataset(res.data)
    } catch {
      message.error('加载知识库信息失败')
    }
  }

  const fetchDocuments = useCallback(async (p = docPage, kw = keyword) => {
    setDocLoading(true)
    try {
      const res = await listDocuments(id, p, 10, kw)
      setDocuments(res.data.data || [])
      setDocTotal(res.data.total || 0)
    } catch {
      message.error('加载文档列表失败')
    } finally {
      setDocLoading(false)
    }
  }, [id, docPage, keyword])

  useEffect(() => {
    fetchDataset()
  }, [id])

  useEffect(() => {
    fetchDocuments(docPage, keyword)
  }, [docPage])

  const handleUploadSuccess = () => {
    setUploadOpen(false)
    fetchDocuments(1)
    setDocPage(1)
    fetchDataset()
  }

  return (
    <div style={{ background: '#fff', padding: 24, borderRadius: 8 }}>
      <div style={{ marginBottom: 16 }}>
        <Button icon={<ArrowLeftOutlined />} onClick={() => navigate('/')}>返回</Button>
      </div>

      {dataset && (
        <Descriptions title={dataset.name} bordered column={2} style={{ marginBottom: 24 }}>
          <Descriptions.Item label="描述">{dataset.description || '无描述'}</Descriptions.Item>
          <Descriptions.Item label="文档数量">{dataset.document_count || 0}</Descriptions.Item>
          <Descriptions.Item label="字数">{dataset.word_count || 0}</Descriptions.Item>
          <Descriptions.Item label="嵌入模型">
            {dataset.embedding_model ? <Tag color="green">{dataset.embedding_model}</Tag> : <Tag color="red">未设置</Tag>}
          </Descriptions.Item>
          <Descriptions.Item label="创建时间">
            {new Date(dataset.created_at * 1000).toLocaleString('zh-CN')}
          </Descriptions.Item>
          <Descriptions.Item label="索引方式">
            {dataset.indexing_technique === 'high_quality' ? '高质量' : '经济'}
          </Descriptions.Item>
        </Descriptions>
      )}

      <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 16 }}>
        <h3 style={{ margin: 0 }}>文档列表</h3>
        <Space>
          <Input.Search
            placeholder="搜索文档..."
            value={keyword}
            onChange={(e) => setKeyword(e.target.value)}
            onSearch={(v) => { setDocPage(1); fetchDocuments(1, v) }}
            style={{ width: 250 }}
            allowClear
          />
          <Button icon={<ReloadOutlined />} onClick={() => fetchDocuments()}>刷新</Button>
          <Button type="primary" icon={<UploadOutlined />} onClick={() => setUploadOpen(true)}>
            上传文件
          </Button>
        </Space>
      </div>

      <DocumentList
        datasetId={id}
        documents={documents}
        loading={docLoading}
        total={docTotal}
        page={docPage}
        onPageChange={(p) => setDocPage(p)}
        onRefresh={() => fetchDocuments()}
      />

      <UploadModal
        open={uploadOpen}
        onCancel={() => setUploadOpen(false)}
        onSuccess={handleUploadSuccess}
        datasetId={id}
        currentEmbeddingModel={dataset?.embedding_model}
      />
    </div>
  )
}
