import { Select, Tag } from 'antd'

const PRIORITY_OPTIONS = [
  { value: 0, label: '低', color: 'default' },
  { value: 1, label: '中', color: 'blue' },
  { value: 2, label: '高', color: 'orange' },
  { value: 3, label: '紧急', color: 'red' },
]

export default function PrioritySelect({ value, onChange }) {
  return (
    <Select value={value} onChange={onChange} style={{ width: '100%' }}>
      {PRIORITY_OPTIONS.map((opt) => (
        <Select.Option key={opt.value} value={opt.value}>
          <Tag color={opt.color}>{opt.value}</Tag> {opt.label}
        </Select.Option>
      ))}
    </Select>
  )
}

export { PRIORITY_OPTIONS }
