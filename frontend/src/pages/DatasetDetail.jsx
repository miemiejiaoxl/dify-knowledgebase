import { useState, useEffect, useCallback } from 'react'
import { useParams, useNavigate } from 'react-router-dom'
import { Button, Space, Tag, message, Input, Menu, Layout } from 'antd'
import { ArrowLeftOutlined, UploadOutlined, ReloadOutlined, FileTextOutlined, SettingOutlined } from '@ant-design/icons'
import { getDataset, listDocuments } from '../api/client'
import DocumentList from '../components/DocumentList'
import UploadModal from '../components/UploadModal'
import DatasetSettings from '../components/DatasetSettings'

const { Sider, Content } = Layout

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
  const [activeTab, setActiveTab] = useState('documents')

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

  const menuItems = [
    { key: 'documents', icon: <FileTextOutlined />, label: '文档' },
    { key: 'settings', icon: <SettingOutlined />, label: '设置' },
  ]

  return (
    <div style={{ padding: '24px 32px', animation: 'fadeIn 0.4s ease' }}>
      <Layout className="tech-panel" style={{ minHeight: 'calc(100vh - 104px)' }}>
        <Sider width={200} className="detail-sider">
          <div style={{ padding: '16px 12px' }}>
            <Button
              icon={<ArrowLeftOutlined />}
              onClick={() => navigate('/')}
              block
              style={{ height: 36 }}
            >
              返回
            </Button>
          </div>
          {dataset && (
            <div style={{ padding: '8px 18px 18px', borderBottom: '1px solid rgba(0,212,255,0.1)' }}>
              <h4 style={{
                margin: '0 0 6px', fontSize: 15, fontWeight: 800,
                color: '#e8f4ff', letterSpacing: '0.02em',
                overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap',
              }}>
                {dataset.name}
              </h4>
              <div style={{ fontSize: 12, color: '#3d6a8e', display: 'flex', alignItems: 'center', gap: 6 }}>
                <FileTextOutlined />
                <span style={{ color: '#00d4ff', fontWeight: 700, fontFamily: 'monospace' }}>{dataset.document_count || 0}</span>
                <span>个文档</span>
              </div>
              {dataset.embedding_model && (
                <Tag color="cyan" style={{ marginTop: 8, fontSize: 10, borderRadius: 2 }}>
                  {dataset.embedding_model}
                </Tag>
              )}
              <div style={{
                marginTop: 10, fontSize: 10, color: '#3d6a8e',
                fontFamily: 'monospace', opacity: 0.6,
                overflow: 'hidden', textOverflow: 'ellipsis',
              }}>
                ID: {dataset.id.slice(0, 8)}...
              </div>
            </div>
          )}
          <Menu
            mode="inline"
            selectedKeys={[activeTab]}
            onClick={({ key }) => setActiveTab(key)}
            items={menuItems}
            style={{ marginTop: 8 }}
          />
        </Sider>
        <Content style={{ padding: 28 }}>
          {activeTab === 'documents' && (
            <div style={{ animation: 'fadeIn 0.3s ease' }}>
              <div className="page-header">
                <div className="title-bar">
                  <div>
                    <h3 className="page-title" style={{ fontSize: 20 }}>文档列表</h3>
                    <div className="page-subtitle">Document Registry</div>
                  </div>
                </div>
                <Space>
                  <Input.Search
                    placeholder="搜索文档..."
                    value={keyword}
                    onChange={(e) => setKeyword(e.target.value)}
                    onSearch={(v) => { setDocPage(1); fetchDocuments(1, v) }}
                    style={{ width: 240 }}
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
            </div>
          )}

          {activeTab === 'settings' && dataset && (
            <div style={{ animation: 'fadeIn 0.3s ease' }}>
              <DatasetSettings dataset={dataset} onUpdate={fetchDataset} />
            </div>
          )}

          <UploadModal
            open={uploadOpen}
            onCancel={() => setUploadOpen(false)}
            onSuccess={handleUploadSuccess}
            datasetId={id}
            currentEmbeddingModel={dataset?.embedding_model}
          />
        </Content>
      </Layout>
    </div>
  )
}
