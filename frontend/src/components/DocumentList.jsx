import { Table, Button, Tag, Modal, message } from 'antd'
import { DeleteOutlined, FileTextOutlined } from '@ant-design/icons'
import { deleteDocument } from '../api/client'

const STATUS_MAP = {
  indexing: { text: '索引中', color: 'processing' },
  queuing: { text: '排队中', color: 'default' },
  parsing: { text: '解析中', color: 'processing' },
  splitting: { text: '分割中', color: 'processing' },
  completed: { text: '已完成', color: 'success' },
  finished: { text: '已完成', color: 'success' },
  available: { text: '已完成', color: 'success' },
  error: { text: '错误', color: 'error' },
  failed: { text: '失败', color: 'error' },
}

export default function DocumentList({ datasetId, documents, loading, total, page, onPageChange, onRefresh }) {
  const handleDelete = (record) => {
    Modal.confirm({
      title: '确认删除',
      content: `确定要删除文档 "${record.name}" 吗？`,
      okText: '删除',
      okType: 'danger',
      cancelText: '取消',
      onOk: async () => {
        try {
          await deleteDocument(datasetId, record.id)
          message.success('文档删除成功')
          onRefresh?.()
        } catch {
          message.error('删除失败')
        }
      },
    })
  }

  const columns = [
    {
      title: '文档名称', dataIndex: 'name', key: 'name', ellipsis: true,
      render: (v) => (
        <span style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
          <FileTextOutlined style={{ color: '#00d4ff', fontSize: 14, opacity: 0.6 }} />
          <span style={{ fontWeight: 600 }}>{v}</span>
        </span>
      ),
    },
    {
      title: '状态', key: 'status', width: 100,
      render: (_, record) => {
        const status = record.indexing_status || record.display_status || record.status || 'unknown'
        const info = STATUS_MAP[status] || { text: status, color: 'default' }
        return <Tag color={info.color} style={{ borderRadius: 2, letterSpacing: '0.04em' }}>{info.text}</Tag>
      },
    },
    {
      title: '字数', dataIndex: 'word_count', key: 'word_count', width: 100,
      render: (v) => <span style={{ color: '#7eb8e0', fontFamily: 'monospace' }}>{(v || 0).toLocaleString()}</span>,
    },
    {
      title: '创建时间', dataIndex: 'created_at', key: 'created_at', width: 170,
      render: (v) => <span style={{ color: '#3d6a8e', fontSize: 12, fontFamily: 'monospace' }}>{new Date(v * 1000).toLocaleString('zh-CN')}</span>,
    },
    {
      title: '操作', key: 'action', width: 70, align: 'center',
      render: (_, record) => (
        <Button danger size="small" icon={<DeleteOutlined />} onClick={() => handleDelete(record)} />
      ),
    },
  ]

  return (
    <div className="dark-table">
      <Table
        columns={columns}
        dataSource={documents}
        rowKey="id"
        loading={loading}
        pagination={{
          current: page,
          total,
          pageSize: 10,
          onChange: onPageChange,
          showTotal: (t) => `共 ${t} 条`,
        }}
      />
    </div>
  )
}
