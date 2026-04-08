import { useState, useEffect } from 'react'
import {
  Card,
  Button,
  Table,
  Space,
  Tag,
  Typography,
  Modal,
  Form,
  Input,
  Select,
  Tooltip,
  Popconfirm,
  message,
  Row,
  Col,
  Statistic,
  Empty,
} from 'antd'
import {
  PlusOutlined,
  EditOutlined,
  DeleteOutlined,
  FolderOpenOutlined,
  WarningOutlined,
  FileTextOutlined,
} from '@ant-design/icons'
import { useNavigate } from 'react-router-dom'
import type { ColumnsType } from 'antd/es/table'
import type { Project } from '../../types'
import { projectApi } from '../../api'

const { Title } = Typography

const BRIDGE_TYPES = [
  '梁式桥（简支T梁）',
  '梁式桥（小箱梁）',
  '梁式桥（板梁）',
  '连续梁桥',
  '连续刚构桥',
  '拱桥',
  '斜拉桥',
  '悬索桥',
  '其他',
]

export default function ProjectListPage() {
  const navigate = useNavigate()
  const [projects, setProjects] = useState<Project[]>([])
  const [loading, setLoading] = useState(false)
  const [modalOpen, setModalOpen] = useState(false)
  const [editingProject, setEditingProject] = useState<Project | null>(null)
  const [form] = Form.useForm()
  const [total, setTotal] = useState(0)
  const [page, setPage] = useState(1)

  const fetchProjects = async () => {
    setLoading(true)
    try {
      const res = await projectApi.list({ page: page - 1, size: 10 }) as any
      setProjects(res.content || [])
      setTotal(res.totalElements || 0)
    } catch {
      // 开发阶段使用mock数据
      setProjects(MOCK_PROJECTS)
      setTotal(MOCK_PROJECTS.length)
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    fetchProjects()
  }, [page])

  const handleCreate = () => {
    setEditingProject(null)
    form.resetFields()
    setModalOpen(true)
  }

  const handleEdit = (project: Project) => {
    setEditingProject(project)
    form.setFieldsValue(project)
    setModalOpen(true)
  }

  const handleDelete = async (id: number) => {
    try {
      await projectApi.delete(id)
      message.success('项目已删除')
      fetchProjects()
    } catch {
      message.error('删除失败')
    }
  }

  const handleSubmit = async () => {
    try {
      const values = await form.validateFields()
      if (editingProject) {
        await projectApi.update(editingProject.id, values)
        message.success('项目已更新')
      } else {
        await projectApi.create(values)
        message.success('项目已创建')
      }
      setModalOpen(false)
      fetchProjects()
    } catch {
      message.error('操作失败')
    }
  }

  const columns: ColumnsType<Project> = [
    {
      title: '项目名称',
      dataIndex: 'name',
      key: 'name',
      render: (text, record) => (
        <a onClick={() => navigate(`/projects/${record.id}`)}>{text}</a>
      ),
    },
    {
      title: '桥梁名称',
      dataIndex: 'bridgeName',
      key: 'bridgeName',
    },
    {
      title: '桥型',
      dataIndex: 'bridgeType',
      key: 'bridgeType',
      render: (text) => <Tag>{text}</Tag>,
    },
    {
      title: '孔数',
      dataIndex: 'totalSpans',
      key: 'totalSpans',
      align: 'center',
      width: 80,
    },
    {
      title: '图纸集',
      dataIndex: 'drawingSetCount',
      key: 'drawingSetCount',
      align: 'center',
      width: 80,
      render: (count) => <Tag color="blue">{count} 套</Tag>,
    },
    {
      title: '冲突',
      dataIndex: 'conflictCount',
      key: 'conflictCount',
      align: 'center',
      width: 80,
      render: (count) =>
        count > 0 ? (
          <Tag color="red" icon={<WarningOutlined />}>
            {count}
          </Tag>
        ) : (
          <Tag color="green">无</Tag>
        ),
    },
    {
      title: '状态',
      dataIndex: 'status',
      key: 'status',
      width: 80,
      render: (status) => (
        <Tag color={status === 'active' ? 'green' : 'default'}>
          {status === 'active' ? '进行中' : '已归档'}
        </Tag>
      ),
    },
    {
      title: '创建时间',
      dataIndex: 'createdAt',
      key: 'createdAt',
      width: 160,
    },
    {
      title: '操作',
      key: 'action',
      width: 160,
      render: (_, record) => (
        <Space>
          <Tooltip title="查看详情">
            <Button
              type="text"
              icon={<FolderOpenOutlined />}
              onClick={() => navigate(`/projects/${record.id}`)}
            />
          </Tooltip>
          <Tooltip title="编辑">
            <Button
              type="text"
              icon={<EditOutlined />}
              onClick={() => handleEdit(record)}
            />
          </Tooltip>
          <Popconfirm
            title="确认删除？"
            description="删除后不可恢复，包括所有图纸和分析结果。"
            onConfirm={() => handleDelete(record.id)}
          >
            <Tooltip title="删除">
              <Button type="text" danger icon={<DeleteOutlined />} />
            </Tooltip>
          </Popconfirm>
        </Space>
      ),
    },
  ]

  return (
    <div>
      <div style={{ marginBottom: 24 }}>
        <Row gutter={16} style={{ marginBottom: 24 }}>
          <Col span={6}>
            <Card>
              <Statistic
                title="项目总数"
                value={total}
                prefix={<FolderOpenOutlined />}
              />
            </Card>
          </Col>
          <Col span={6}>
            <Card>
              <Statistic
                title="待处理冲突"
                value={projects.reduce((s, p) => s + (p.conflictCount || 0), 0)}
                prefix={<WarningOutlined />}
                valueStyle={{ color: '#ff4d4f' }}
              />
            </Card>
          </Col>
          <Col span={6}>
            <Card>
              <Statistic
                title="图纸总套数"
                value={projects.reduce((s, p) => s + (p.drawingSetCount || 0), 0)}
                prefix={<FileTextOutlined />}
              />
            </Card>
          </Col>
        </Row>
      </div>

      <Card
        title={<Title level={4} style={{ margin: 0 }}>项目列表</Title>}
        extra={
          <Button type="primary" icon={<PlusOutlined />} onClick={handleCreate}>
            新建项目
          </Button>
        }
      >
        <Table
          columns={columns}
          dataSource={projects}
          rowKey="id"
          loading={loading}
          pagination={{
            total,
            current: page,
            pageSize: 10,
            onChange: setPage,
            showTotal: (t) => `共 ${t} 个项目`,
          }}
          locale={{ emptyText: <Empty description="暂无项目，点击「新建项目」开始" /> }}
        />
      </Card>

      <Modal
        title={editingProject ? '编辑项目' : '新建项目'}
        open={modalOpen}
        onOk={handleSubmit}
        onCancel={() => setModalOpen(false)}
        width={520}
      >
        <Form form={form} layout="vertical" style={{ marginTop: 16 }}>
          <Form.Item
            name="name"
            label="项目名称"
            rules={[{ required: true, message: '请输入项目名称' }]}
          >
            <Input placeholder="如：XX高速公路XX桥施工图审查" />
          </Form.Item>
          <Form.Item
            name="bridgeName"
            label="桥梁名称"
            rules={[{ required: true, message: '请输入桥梁名称' }]}
          >
            <Input placeholder="如：XX大桥" />
          </Form.Item>
          <Row gutter={16}>
            <Col span={12}>
              <Form.Item name="bridgeType" label="桥型">
                <Select options={BRIDGE_TYPES.map((t) => ({ value: t, label: t }))} />
              </Form.Item>
            </Col>
            <Col span={12}>
              <Form.Item name="totalSpans" label="总孔数">
                <Input type="number" min={1} />
              </Form.Item>
            </Col>
          </Row>
        </Form>
      </Modal>
    </div>
  )
}

// Mock 数据（开发调试用）
const MOCK_PROJECTS: Project[] = [
  {
    id: 1,
    name: 'XX高速公路1标段桥梁审图',
    bridgeName: 'XX大桥',
    bridgeType: '梁式桥（小箱梁）',
    totalSpans: 5,
    status: 'active',
    createdAt: '2026-03-01 09:00',
    updatedAt: '2026-03-15 14:30',
    drawingSetCount: 2,
    conflictCount: 8,
  },
  {
    id: 2,
    name: 'YY互通式立交桥检查',
    bridgeName: 'YY立交桥',
    bridgeType: '连续梁桥',
    totalSpans: 12,
    status: 'active',
    createdAt: '2026-03-05 10:00',
    updatedAt: '2026-03-16 09:00',
    drawingSetCount: 1,
    conflictCount: 3,
  },
]
