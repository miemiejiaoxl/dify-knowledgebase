import { useState, useEffect, useCallback } from 'react'
import { useNavigate } from 'react-router-dom'
import { Table, Button, Space, Modal, message, Tag } from 'antd'
import { PlusOutlined, DeleteOutlined, EyeOutlined, ReloadOutlined } from '@ant-design/icons'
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

  useEffect(() => {
    fetchDatasets(page)
  }, [page])

  const handleCreate = async (values) => {
    setCreateLoading(true)
    try {
      await createDataset({ ...values, indexing_technique: 'high_quality' })
      message.success('知识库创建成功')
      setCreateOpen(false)
      fetchDatasets(1)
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
        } catch (e) {
          message.error('删除失败')
        }
      },
    })
  }

  const columns = [
    { title: '名称', dataIndex: 'name', key: 'name' },
    { title: '描述', dataIndex: 'description', key: 'description', render: (v) => v || '无描述' },
    { title: '文档数量', dataIndex: 'document_count', key: 'document_count', render: (v) => v || 0 },
    { title: '字数', dataIndex: 'word_count', key: 'word_count', render: (v) => v || 0 },
    {
      title: '创建时间', dataIndex: 'created_at', key: 'created_at',
      render: (v) => new Date(v * 1000).toLocaleString('zh-CN'),
    },
    {
      title: '嵌入模型', dataIndex: 'embedding_model', key: 'embedding_model',
      render: (v) => v ? <Tag color="green">{v}</Tag> : <Tag color="red">未设置</Tag>,
    },
    {
      title: '操作', key: 'action',
      render: (_, record) => (
        <Space>
          <Button type="primary" size="small" icon={<EyeOutlined />} onClick={() => navigate(`/datasets/${record.id}`)}>
            详情
          </Button>
          <Button danger size="small" icon={<DeleteOutlined />} onClick={() => handleDelete(record)}>
            删除
          </Button>
        </Space>
      ),
    },
  ]

  return (
    <div style={{ background: '#fff', padding: 24, borderRadius: 8 }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 16 }}>
        <h2 style={{ margin: 0 }}>知识库列表</h2>
        <Space>
          <Button icon={<ReloadOutlined />} onClick={() => fetchDatasets()}>刷新</Button>
          <Button type="primary" icon={<PlusOutlined />} onClick={() => setCreateOpen(true)}>创建知识库</Button>
        </Space>
      </div>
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
      <CreateDatasetModal
        open={createOpen}
        onCancel={() => setCreateOpen(false)}
        onOk={handleCreate}
        loading={createLoading}
      />
    </div>
  )
}
