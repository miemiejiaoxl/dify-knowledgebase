import { useState, useEffect } from 'react'
import { Row, Col, Button, Tag, Table, Descriptions, message } from 'antd'
import {
  ReloadOutlined, ThunderboltOutlined, ClockCircleOutlined,
  SyncOutlined, DashboardOutlined, TeamOutlined,
  CloudServerOutlined, SwapOutlined, CheckCircleOutlined,
  FieldTimeOutlined, DatabaseOutlined, ArrowUpOutlined, ArrowDownOutlined,
} from '@ant-design/icons'
import { getQueueStatus } from '../api/client'

const formatBytes = (bytes) => {
  if (!bytes || bytes === 0) return '0 B'
  const units = ['B', 'KB', 'MB', 'GB']
  const i = Math.floor(Math.log(bytes) / Math.log(1024))
  return `${(bytes / Math.pow(1024, i)).toFixed(i > 0 ? 1 : 0)} ${units[i]}`
}

const formatRate = (rate) => {
  if (!rate || rate === 0) return '0'
  return rate < 1 ? rate.toFixed(2) : rate.toFixed(1)
}

const stateMap = {
  running: { text: 'RUNNING', color: '#00ff88' },
  idle: { text: 'IDLE', color: '#ffbe0b' },
  flow: { text: 'FLOW', color: '#a855f7' },
}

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

  const s = status || {}
  const stateInfo = stateMap[s.state] || { text: s.state?.toUpperCase() || 'UNKNOWN', color: '#3d6a8e' }

  const consumerColumns = [
    {
      title: '消费者标签', dataIndex: 'consumer_tag', key: 'consumer_tag', ellipsis: true,
      render: (v) => <code style={{ color: '#00d4ff', fontSize: 12, background: 'rgba(0,212,255,0.06)', padding: '2px 6px', borderRadius: 2 }}>{v}</code>,
    },
    {
      title: '通道', dataIndex: 'channel_details', key: 'channel_details',
      render: (v) => <span style={{ color: '#7eb8e0', fontFamily: 'monospace', fontSize: 12 }}>{v || '--'}</span>,
    },
    {
      title: 'Prefetch', dataIndex: 'prefetch_count', key: 'prefetch_count', width: 90, align: 'center',
      render: (v) => <span style={{ color: '#a855f7', fontWeight: 700, fontFamily: 'monospace' }}>{v}</span>,
    },
    {
      title: '确认模式', dataIndex: 'ack_required', key: 'ack_required', width: 90, align: 'center',
      render: (v) => v
        ? <Tag color="green" style={{ borderRadius: 2 }}>ACK</Tag>
        : <Tag color="orange" style={{ borderRadius: 2 }}>NO-ACK</Tag>,
    },
  ]

  return (
    <div className="page-container">
      {/* 页头 */}
      <div className="tech-panel scan-line" style={{ padding: 28, marginBottom: 20 }}>
        <div className="page-header" style={{ marginBottom: 0 }}>
          <div className="title-bar">
            <div>
              <h2 className="page-title">作业队列</h2>
              <div className="page-subtitle">Job Queue Monitor</div>
            </div>
          </div>
          <div style={{ display: 'flex', alignItems: 'center', gap: 16 }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
              <span className={`pulse-dot ${s.error ? 'pulse-dot--danger' : ''}`} />
              <span style={{ fontSize: 11, color: '#3d6a8e', letterSpacing: '0.1em', textTransform: 'uppercase' }}>
                {s.error ? 'OFFLINE' : 'LIVE'}
              </span>
            </div>
            <Button icon={<ReloadOutlined />} onClick={fetchStatus} loading={loading}>刷新</Button>
          </div>
        </div>
      </div>

      {s.error ? (
        <div className="tech-panel" style={{ textAlign: 'center', padding: 64 }}>
          <Tag color="red" style={{ fontSize: 14, padding: '4px 20px', marginBottom: 16 }}>CONNECTION FAILED</Tag>
          <p style={{ color: '#7eb8e0', margin: 0 }}>{s.error}</p>
        </div>
      ) : (
        <>
          {/* 区域 1 — 概览卡片 */}
          <Row gutter={[16, 16]} style={{ marginBottom: 20 }}>
            <Col span={6}>
              <div className="data-card data-card--green">
                <DashboardOutlined className="data-icon" />
                <div className="data-label">队列状态</div>
                <div className="data-value" style={{ fontSize: 22 }}>
                  <span style={{ display: 'inline-flex', alignItems: 'center', gap: 8 }}>
                    <span className="pulse-dot" style={{ width: 8, height: 8 }} />
                    {stateInfo.text}
                  </span>
                </div>
              </div>
            </Col>
            <Col span={6}>
              <div className="data-card data-card--blue">
                <ThunderboltOutlined className="data-icon" />
                <div className="data-label">总消息数</div>
                <div className="data-value">{s.messages ?? '--'}</div>
              </div>
            </Col>
            <Col span={6}>
              <div className="data-card data-card--amber">
                <ClockCircleOutlined className="data-icon" />
                <div className="data-label">待处理</div>
                <div className="data-value">
                  {s.messages_ready ?? '--'}
                  {s.messages_ready > 0 && (
                    <span className="pulse-dot pulse-dot--warning" style={{ marginLeft: 10, verticalAlign: 'middle' }} />
                  )}
                </div>
              </div>
            </Col>
            <Col span={6}>
              <div className="data-card data-card--purple">
                <SyncOutlined className="data-icon" spin={s.messages_unacknowledged > 0} />
                <div className="data-label">处理中</div>
                <div className="data-value">{s.messages_unacknowledged ?? '--'}</div>
              </div>
            </Col>
          </Row>

          {/* 区域 2 — 队列详情面板 */}
          {status && (
            <div className="tech-panel" style={{ padding: 24, marginBottom: 20 }}>
              <div className="title-bar" style={{ marginBottom: 20 }}>
                <div>
                  <h3 className="page-title" style={{ fontSize: 18 }}>队列详情</h3>
                  <div className="page-subtitle">Queue Details</div>
                </div>
              </div>

              <Row gutter={24}>
                {/* 左栏 — 基本信息 */}
                <Col span={12}>
                  <Descriptions column={1} size="small" bordered
                    labelStyle={{ color: '#3d6a8e', background: 'rgba(0,212,255,0.03)', width: 130 }}
                    contentStyle={{ color: '#e8f4ff', background: 'rgba(0,0,0,0.2)' }}
                  >
                    <Descriptions.Item label={<><CloudServerOutlined style={{ marginRight: 6 }} />队列名称</>}>
                      <code style={{ color: '#00d4ff', fontSize: 13, fontFamily: 'monospace' }}>{s.queue_name}</code>
                    </Descriptions.Item>
                    <Descriptions.Item label={<><DashboardOutlined style={{ marginRight: 6 }} />运行状态</>}>
                      <span style={{ color: stateInfo.color, fontWeight: 700 }}>{stateInfo.text}</span>
                    </Descriptions.Item>
                    <Descriptions.Item label={<><FieldTimeOutlined style={{ marginRight: 6 }} />空闲时间</>}>
                      <span style={{ fontFamily: 'monospace', fontSize: 12, color: '#7eb8e0' }}>
                        {s.idle_since || '活跃中'}
                      </span>
                    </Descriptions.Item>
                    <Descriptions.Item label={<><TeamOutlined style={{ marginRight: 6 }} />消费者</>}>
                      <span style={{ color: '#00ff88', fontWeight: 700, fontFamily: 'monospace' }}>{s.consumers}</span>
                    </Descriptions.Item>
                    <Descriptions.Item label={<><DatabaseOutlined style={{ marginRight: 6 }} />内存占用</>}>
                      <span style={{ color: '#a855f7', fontWeight: 700, fontFamily: 'monospace' }}>{formatBytes(s.memory)}</span>
                    </Descriptions.Item>
                  </Descriptions>
                </Col>

                {/* 右栏 — 吞吐统计 */}
                <Col span={12}>
                  <Descriptions column={1} size="small" bordered
                    labelStyle={{ color: '#3d6a8e', background: 'rgba(0,212,255,0.03)', width: 130 }}
                    contentStyle={{ color: '#e8f4ff', background: 'rgba(0,0,0,0.2)' }}
                  >
                    <Descriptions.Item label={<><ArrowUpOutlined style={{ marginRight: 6 }} />入队速率</>}>
                      <span style={{ color: '#00d4ff', fontWeight: 700, fontFamily: 'monospace' }}>{formatRate(s.publish_rate)}</span>
                      <span style={{ color: '#3d6a8e', fontSize: 11, marginLeft: 4 }}>msg/s</span>
                    </Descriptions.Item>
                    <Descriptions.Item label={<><ArrowDownOutlined style={{ marginRight: 6 }} />出队速率</>}>
                      <span style={{ color: '#3b82f6', fontWeight: 700, fontFamily: 'monospace' }}>{formatRate(s.deliver_rate)}</span>
                      <span style={{ color: '#3d6a8e', fontSize: 11, marginLeft: 4 }}>msg/s</span>
                    </Descriptions.Item>
                    <Descriptions.Item label={<><CheckCircleOutlined style={{ marginRight: 6 }} />确认速率</>}>
                      <span style={{ color: '#00ff88', fontWeight: 700, fontFamily: 'monospace' }}>{formatRate(s.ack_rate)}</span>
                      <span style={{ color: '#3d6a8e', fontSize: 11, marginLeft: 4 }}>msg/s</span>
                    </Descriptions.Item>
                    <Descriptions.Item label={<><SwapOutlined style={{ marginRight: 6 }} />消息体积</>}>
                      <span style={{ fontFamily: 'monospace', fontSize: 12 }}>
                        <span style={{ color: '#e8f4ff' }}>{formatBytes(s.message_bytes)}</span>
                        <span style={{ color: '#3d6a8e', margin: '0 4px' }}>/</span>
                        <span style={{ color: '#ffbe0b' }}>{formatBytes(s.message_bytes_ready)}</span>
                        <span style={{ color: '#3d6a8e', fontSize: 10, marginLeft: 4 }}>待处理</span>
                        <span style={{ color: '#3d6a8e', margin: '0 4px' }}>/</span>
                        <span style={{ color: '#a855f7' }}>{formatBytes(s.message_bytes_unacknowledged)}</span>
                        <span style={{ color: '#3d6a8e', fontSize: 10, marginLeft: 4 }}>处理中</span>
                      </span>
                    </Descriptions.Item>
                    <Descriptions.Item label={<><ThunderboltOutlined style={{ marginRight: 6 }} />累计统计</>}>
                      <span style={{ fontFamily: 'monospace', fontSize: 12 }}>
                        <span style={{ color: '#00d4ff' }}>{(s.total_published || 0).toLocaleString()}</span>
                        <span style={{ color: '#3d6a8e', fontSize: 10, marginLeft: 4 }}>发布</span>
                        <span style={{ color: '#3d6a8e', margin: '0 6px' }}>|</span>
                        <span style={{ color: '#3b82f6' }}>{(s.total_delivered || 0).toLocaleString()}</span>
                        <span style={{ color: '#3d6a8e', fontSize: 10, marginLeft: 4 }}>投递</span>
                        <span style={{ color: '#3d6a8e', margin: '0 6px' }}>|</span>
                        <span style={{ color: '#00ff88' }}>{(s.total_acked || 0).toLocaleString()}</span>
                        <span style={{ color: '#3d6a8e', fontSize: 10, marginLeft: 4 }}>确认</span>
                      </span>
                    </Descriptions.Item>
                  </Descriptions>
                </Col>
              </Row>
            </div>
          )}

          {/* 区域 3 — 消费者列表 */}
          {status && (
            <div className="tech-panel" style={{ padding: 24 }}>
              <div className="title-bar" style={{ marginBottom: 20 }}>
                <div>
                  <h3 className="page-title" style={{ fontSize: 18 }}>
                    消费者列表
                    <Tag color="cyan" style={{ marginLeft: 12, borderRadius: 2, verticalAlign: 'middle', fontSize: 12 }}>
                      {s.consumers || 0}
                    </Tag>
                  </h3>
                  <div className="page-subtitle">Consumer Instances</div>
                </div>
              </div>

              {s.consumer_details?.length > 0 ? (
                <div className="dark-table">
                  <Table
                    columns={consumerColumns}
                    dataSource={s.consumer_details}
                    rowKey="consumer_tag"
                    pagination={false}
                    size="small"
                  />
                </div>
              ) : (
                <div style={{ textAlign: 'center', padding: '32px 0', color: '#3d6a8e' }}>
                  <TeamOutlined style={{ fontSize: 32, opacity: 0.3, marginBottom: 12, display: 'block' }} />
                  <span style={{ letterSpacing: '0.1em', textTransform: 'uppercase', fontSize: 12 }}>
                    No Active Consumers
                  </span>
                </div>
              )}
            </div>
          )}
        </>
      )}
    </div>
  )
}
