import { useState, useEffect } from 'react'
import { useParams, useNavigate } from 'react-router-dom'
import {
  Card,
  Tabs,
  Button,
  Space,
  Typography,
  Breadcrumb,
  Row,
  Col,
  Statistic,
  Badge,
  Spin,
} from 'antd'
import {
  FileTextOutlined,
  WarningOutlined,
  CalculatorOutlined,
  SearchOutlined,
  HomeOutlined,
  ArrowLeftOutlined,
} from '@ant-design/icons'
import DrawingSetPage from '../drawings/DrawingSetPage'
import ReviewPage from '../review/ReviewPage'
import QuantitiesPage from '../quantities/QuantitiesPage'
import type { Project } from '../../types'
import { projectApi } from '../../api'

const { Title, Text } = Typography

export default function ProjectDetailPage() {
  const { projectId } = useParams<{ projectId: string }>()
  const navigate = useNavigate()
  const [project, setProject] = useState<Project | null>(null)
  const [loading, setLoading] = useState(true)
  const [activeTab, setActiveTab] = useState('drawings')

  useEffect(() => {
    if (projectId) {
      projectApi
        .get(Number(projectId))
        .then((res) => setProject(res as any))
        .catch(() => {
          // Mock 数据
          setProject({
            id: Number(projectId),
            name: 'XX高速公路1标段桥梁审图',
            bridgeName: 'XX大桥',
            bridgeType: '梁式桥（小箱梁）',
            totalSpans: 5,
            status: 'active',
            createdAt: '2026-03-01',
            updatedAt: '2026-03-15',
            drawingSetCount: 2,
            conflictCount: 8,
          })
        })
        .finally(() => setLoading(false))
    }
  }, [projectId])

  if (loading) {
    return (
      <div style={{ textAlign: 'center', padding: 80 }}>
        <Spin size="large" />
      </div>
    )
  }

  if (!project) return null

  const tabItems = [
    {
      key: 'drawings',
      label: (
        <span>
          <FileTextOutlined />
          图纸管理
        </span>
      ),
      children: <DrawingSetPage projectId={Number(projectId)} />,
    },
    {
      key: 'review',
      label: (
        <span>
          <SearchOutlined />
          <Badge count={project.conflictCount} size="small" offset={[4, 0]}>
            智能审图
          </Badge>
        </span>
      ),
      children: <ReviewPage projectId={Number(projectId)} />,
    },
    {
      key: 'quantities',
      label: (
        <span>
          <CalculatorOutlined />
          工程量
        </span>
      ),
      children: <QuantitiesPage projectId={Number(projectId)} />,
    },
  ]

  return (
    <div>
      {/* 面包屑 */}
      <Breadcrumb
        style={{ marginBottom: 16 }}
        items={[
          { title: <HomeOutlined />, onClick: () => navigate('/projects'), href: '#' },
          { title: '项目列表', onClick: () => navigate('/projects'), href: '#' },
          { title: project.name },
        ]}
      />

      {/* 项目信息头部 */}
      <Card style={{ marginBottom: 24 }}>
        <Row gutter={24} align="middle">
          <Col flex="auto">
            <Space direction="vertical" size={4}>
              <Space>
                <Button
                  icon={<ArrowLeftOutlined />}
                  onClick={() => navigate('/projects')}
                  type="text"
                />
                <Title level={3} style={{ margin: 0 }}>
                  {project.name}
                </Title>
              </Space>
              <Text type="secondary">
                桥梁：{project.bridgeName} | 桥型：{project.bridgeType} | 孔数：
                {project.totalSpans}孔
              </Text>
            </Space>
          </Col>
          <Col>
            <Row gutter={32}>
              <Col>
                <Statistic
                  title="图纸集"
                  value={project.drawingSetCount}
                  suffix="套"
                  prefix={<FileTextOutlined />}
                />
              </Col>
              <Col>
                <Statistic
                  title="待处理冲突"
                  value={project.conflictCount}
                  prefix={<WarningOutlined />}
                  valueStyle={{ color: project.conflictCount > 0 ? '#ff4d4f' : '#52c41a' }}
                />
              </Col>
            </Row>
          </Col>
        </Row>
      </Card>

      {/* 功能标签页 */}
      <Card>
        <Tabs
          activeKey={activeTab}
          onChange={setActiveTab}
          items={tabItems}
          size="large"
        />
      </Card>
    </div>
  )
}
