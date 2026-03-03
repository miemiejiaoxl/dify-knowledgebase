import { Routes, Route, Link, useLocation } from 'react-router-dom'
import { Layout, Menu } from 'antd'
import { DatabaseOutlined, CloudUploadOutlined } from '@ant-design/icons'
import DatasetList from './pages/DatasetList'
import DatasetDetail from './pages/DatasetDetail'
import JobQueue from './pages/JobQueue'

const { Header, Content } = Layout

function App() {
  const location = useLocation()

  const menuItems = [
    { key: '/', icon: <DatabaseOutlined />, label: <Link to="/">知识库</Link> },
    { key: '/jobs', icon: <CloudUploadOutlined />, label: <Link to="/jobs">作业队列</Link> },
  ]

  return (
    <Layout style={{ minHeight: '100vh' }}>
      <Header style={{ display: 'flex', alignItems: 'center' }}>
        <div style={{ color: '#fff', fontSize: 18, fontWeight: 'bold', marginRight: 40 }}>
          知识库管理系统
        </div>
        <Menu
          theme="dark"
          mode="horizontal"
          selectedKeys={[location.pathname === '/jobs' ? '/jobs' : '/']}
          items={menuItems}
          style={{ flex: 1 }}
        />
      </Header>
      <Content style={{ padding: '24px', background: '#f5f5f5' }}>
        <Routes>
          <Route path="/" element={<DatasetList />} />
          <Route path="/datasets/:id" element={<DatasetDetail />} />
          <Route path="/jobs" element={<JobQueue />} />
        </Routes>
      </Content>
    </Layout>
  )
}

export default App
