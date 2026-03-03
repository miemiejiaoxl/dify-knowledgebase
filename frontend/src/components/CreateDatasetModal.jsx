import { Modal, Form, Input } from 'antd'

export default function CreateDatasetModal({ open, onCancel, onOk, loading }) {
  const [form] = Form.useForm()

  const handleOk = async () => {
    const values = await form.validateFields()
    await onOk(values)
    form.resetFields()
  }

  return (
    <Modal
      title="创建知识库"
      open={open}
      onOk={handleOk}
      onCancel={() => { form.resetFields(); onCancel() }}
      confirmLoading={loading}
      okText="创建"
      cancelText="取消"
    >
      <Form form={form} layout="vertical">
        <Form.Item
          name="name"
          label="知识库名称"
          rules={[{ required: true, message: '请输入知识库名称' }]}
        >
          <Input placeholder="输入知识库名称" />
        </Form.Item>
        <Form.Item name="description" label="描述">
          <Input.TextArea rows={3} placeholder="输入描述（可选）" />
        </Form.Item>
      </Form>
    </Modal>
  )
}
