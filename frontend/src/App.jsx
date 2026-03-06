import { Routes, Route, Link, useLocation } from 'react-router-dom'
import { Layout, Menu, ConfigProvider, theme } from 'antd'
import { DatabaseOutlined, ThunderboltOutlined } from '@ant-design/icons'
import DatasetList from './pages/DatasetList'
import DatasetDetail from './pages/DatasetDetail'
import JobQueue from './pages/JobQueue'
import './index.css'

const { Header, Content } = Layout

function App() {
  const location = useLocation()

  const menuItems = [
    { key: '/', icon: <DatabaseOutlined />, label: <Link to="/">知识库</Link> },
    { key: '/jobs', icon: <ThunderboltOutlined />, label: <Link to="/jobs">作业队列</Link> },
  ]

  return (
    <ConfigProvider
      theme={{
        algorithm: theme.darkAlgorithm,
        token: {
          colorPrimary: '#00d4ff',
          colorBgContainer: 'rgba(6, 22, 50, 0.85)',
          borderRadius: 2,
          fontFamily: "'Rajdhani', 'Inter', -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif",
        },
      }}
    >
      <Layout style={{ minHeight: '100vh', background: 'transparent' }}>
        <Header className="app-header" style={{ display: 'flex', alignItems: 'center' }}>
          <div className="app-logo">
            <div className="app-logo-icon">
              <DatabaseOutlined />
            </div>
            KNOWLEDGE HUB
          </div>
          <Menu
            theme="dark"
            mode="horizontal"
            selectedKeys={[location.pathname === '/jobs' ? '/jobs' : '/']}
            items={menuItems}
            style={{
              flex: 1,
              background: 'transparent',
              borderBottom: 'none',
              fontWeight: 600,
              letterSpacing: '0.06em',
            }}
          />
          <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            <span className="pulse-dot" />
            <span style={{ fontSize: 11, color: '#3d6a8e', letterSpacing: '0.1em', textTransform: 'uppercase' }}>
              SYSTEM ONLINE
            </span>
          </div>
        </Header>
        <Content style={{ background: 'transparent' }}>
          <Routes>
            <Route path="/" element={<DatasetList />} />
            <Route path="/datasets/:id" element={<DatasetDetail />} />
            <Route path="/jobs" element={<JobQueue />} />
          </Routes>
        </Content>
      </Layout>
    </ConfigProvider>
  )
}

export default App
