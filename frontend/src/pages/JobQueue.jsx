import { useState, useEffect } from 'react'
import { Card, Statistic, Row, Col, Button, message, Tag } from 'antd'
import { ReloadOutlined, CloudUploadOutlined } from '@ant-design/icons'
import { getQueueStatus } from '../api/client'

export default function JobQueue() {
  const [status, setStatus] = useState(null)
  const [loading, setLoading] = useState(false)

  const fetchStatus = async () => {
    setLoading(true)
    try {
      const res = await getQueueStatus()
      setStatus(res.data)
    } catch {
      message.error('获取队列状态失败')
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    fetchStatus()
    const timer = setInterval(fetchStatus, 5000)
    return () => clearInterval(timer)
  }, [])

  return (
    <div style={{ background: '#fff', padding: 24, borderRadius: 8 }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 24 }}>
        <h2 style={{ margin: 0 }}>作业队列</h2>
        <Button icon={<ReloadOutlined />} onClick={fetchStatus} loading={loading}>刷新</Button>
      </div>

      {status?.error ? (
        <Card>
          <Tag color="red">队列连接失败</Tag>
          <p style={{ marginTop: 8 }}>{status.error}</p>
        </Card>
      ) : (
        <Row gutter={16}>
          <Col span={6}>
            <Card>
              <Statistic
                title="队列名称"
                value={status?.queue_name || '-'}
                prefix={<CloudUploadOutlined />}
              />
            </Card>
          </Col>
          <Col span={6}>
            <Card>
              <Statistic title="总消息数" value={status?.messages ?? '-'} />
            </Card>
          </Col>
          <Col span={6}>
            <Card>
              <Statistic title="待处理" value={status?.messages_ready ?? '-'} valueStyle={{ color: status?.messages_ready > 0 ? '#faad14' : '#52c41a' }} />
            </Card>
          </Col>
          <Col span={6}>
            <Card>
              <Statistic title="处理中" value={status?.messages_unacknowledged ?? '-'} valueStyle={{ color: '#1890ff' }} />
            </Card>
          </Col>
        </Row>
      )}

      {status && !status.error && (
        <Row gutter={16} style={{ marginTop: 16 }}>
          <Col span={6}>
            <Card>
              <Statistic title="消费者数量" value={status?.consumers ?? '-'} />
            </Card>
          </Col>
        </Row>
      )}
    </div>
  )
}
