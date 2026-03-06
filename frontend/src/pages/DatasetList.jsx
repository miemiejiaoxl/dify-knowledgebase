import { useState, useEffect, useCallback } from 'react'
import { useNavigate } from 'react-router-dom'
import { Table, Button, Space, Modal, message, Tag, Row, Col } from 'antd'
import { PlusOutlined, DeleteOutlined, RightOutlined, ReloadOutlined, DatabaseOutlined, FileTextOutlined, FontSizeOutlined } from '@ant-design/icons'
import { listDatasets, createDataset, deleteDataset } from '../api/client'
import CreateDatasetModal from '../components/CreateDatasetModal'

export default function DatasetList() {
  const navigate = useNavigate()
  const [datasets, setDatasets] = useState([])
  const [loading, setLoading] = useState(false)
  const [total, setTotal] = useState(0)
  const [page, setPage] = useState(1)
  const [createOpen, setCreateOpen] = useState(false)
  const [createLoading, setCreateLoading] = useState(false)
  const [totalDocs, setTotalDocs] = useState(0)
  const [totalWords, setTotalWords] = useState(0)

  const fetchDatasets = useCallback(async (p = page) => {
    setLoading(true)
    try {
      const res = await listDatasets(p, 10)
      setDatasets(res.data.data || [])
      setTotal(res.data.total || 0)
    } catch (e) {
      message.error('加载知识库列表失败')
    } finally {
      setLoading(false)
    }
  }, [page])

  const fetchStats = useCallback(async () => {
    try {
      const res = await listDatasets(1, 100)
      const all = res.data.data || []
      setTotalDocs(all.reduce((s, d) => s + (d.document_count || 0), 0))
      setTotalWords(all.reduce((s, d) => s + (d.word_count || 0), 0))
    } catch {
      // ignore
    }
  }, [])

  useEffect(() => {
    fetchDatasets(page)
  }, [page])

  useEffect(() => {
    fetchStats()
  }, [])

  const handleCreate = async (values) => {
    setCreateLoading(true)
    try {
      await createDataset(values)
      message.success('知识库创建成功')
      setCreateOpen(false)
      fetchDatasets(1)
      fetchStats()
      setPage(1)
    } catch (e) {
      message.error('创建失败')
    } finally {
      setCreateLoading(false)
    }
  }

  const handleDelete = (record) => {
    Modal.confirm({
      title: '确认删除',
      content: `确定要删除知识库 "${record.name}" 吗？此操作不可撤销。`,
      okText: '删除',
      okType: 'danger',
      cancelText: '取消',
      onOk: async () => {
        try {
          await deleteDataset(record.id)
          message.success('删除成功')
          fetchDatasets()
          fetchStats()
        } catch (e) {
          message.error('删除失败')
        }
      },
    })
  }

  const columns = [
    {
      title: '名称', dataIndex: 'name', key: 'name',
      render: (v) => <span style={{ fontWeight: 700, color: '#e8f4ff', letterSpacing: '0.02em' }}>{v}</span>,
    },
    {
      title: '描述', dataIndex: 'description', key: 'description',
      render: (v) => <span style={{ color: '#3d6a8e' }}>{v || '--'}</span>,
    },
    {
      title: '文档', dataIndex: 'document_count', key: 'document_count', width: 80, align: 'center',
      render: (v) => <span style={{ color: '#00d4ff', fontWeight: 700, fontFamily: 'monospace' }}>{v || 0}</span>,
    },
    {
      title: '字数', dataIndex: 'word_count', key: 'word_count', width: 100, align: 'right',
      render: (v) => <span style={{ fontFamily: 'monospace', color: '#7eb8e0' }}>{(v || 0).toLocaleString()}</span>,
    },
    {
      title: '嵌入模型', dataIndex: 'embedding_model', key: 'embedding_model',
      render: (v) => v
        ? <Tag color="cyan" style={{ borderRadius: 2, letterSpacing: '0.02em' }}>{v}</Tag>
        : <span style={{ color: '#3d6a8e', fontSize: 12 }}>--</span>,
    },
    {
      title: '创建时间', dataIndex: 'created_at', key: 'created_at', width: 170,
      render: (v) => <span style={{ color: '#3d6a8e', fontSize: 12, fontFamily: 'monospace' }}>{new Date(v * 1000).toLocaleString('zh-CN')}</span>,
    },
    {
      title: '操作', key: 'action', width: 140, align: 'center',
      render: (_, record) => (
        <Space>
          <Button type="primary" size="small" icon={<RightOutlined />} onClick={() => navigate(`/datasets/${record.id}`)}>
            进入
          </Button>
          <Button danger size="small" icon={<DeleteOutlined />} onClick={() => handleDelete(record)} />
        </Space>
      ),
    },
  ]

  return (
    <div className="page-container">
      {/* 顶部统计 */}
      <Row gutter={16} style={{ marginBottom: 20 }}>
        <Col span={8}>
          <div className="data-card data-card--cyan">
            <DatabaseOutlined className="data-icon" />
            <div className="data-label">知识库总数</div>
            <div className="data-value">{total}</div>
          </div>
        </Col>
        <Col span={8}>
          <div className="data-card data-card--purple">
            <FileTextOutlined className="data-icon" />
            <div className="data-label">文档总数</div>
            <div className="data-value">{totalDocs}</div>
          </div>
        </Col>
        <Col span={8}>
          <div className="data-card data-card--blue">
            <FontSizeOutlined className="data-icon" />
            <div className="data-label">总字数</div>
            <div className="data-value">{totalWords.toLocaleString()}</div>
          </div>
        </Col>
      </Row>

      {/* 数据表 */}
      <div className="tech-panel scan-line" style={{ padding: 24 }}>
        <div className="page-header">
          <div className="title-bar">
            <div>
              <h2 className="page-title">知识库列表</h2>
              <div className="page-subtitle">Knowledge Base Registry</div>
            </div>
          </div>
          <Space>
            <Button icon={<ReloadOutlined />} onClick={() => { fetchDatasets(); fetchStats() }}>刷新</Button>
            <Button type="primary" icon={<PlusOutlined />} onClick={() => setCreateOpen(true)}>
              创建知识库
            </Button>
          </Space>
        </div>

        <div className="dark-table">
          <Table
            columns={columns}
            dataSource={datasets}
            rowKey="id"
            loading={loading}
            pagination={{
              current: page,
              total,
              pageSize: 10,
              onChange: (p) => setPage(p),
              showTotal: (t) => `共 ${t} 条`,
            }}
          />
        </div>
      </div>

      <CreateDatasetModal
        open={createOpen}
        onCancel={() => setCreateOpen(false)}
        onOk={handleCreate}
        loading={createLoading}
      />
    </div>
  )
}
