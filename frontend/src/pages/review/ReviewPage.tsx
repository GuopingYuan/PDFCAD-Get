import { useState, useEffect } from 'react'
import {
  Button,
  Table,
  Space,
  Tag,
  Typography,
  Row,
  Col,
  Statistic,
  Card,
  Select,
  Input,
  Modal,
  Form,
  Alert,
  Collapse,
  Descriptions,
  Tooltip,
  Badge,
  message,
  Progress,
} from 'antd'
import {
  ExclamationCircleOutlined,
  WarningOutlined,
  InfoCircleOutlined,
  CheckOutlined,
  CloseOutlined,
  PlayCircleOutlined,
  FilePdfOutlined,
  FilterOutlined,
  AimOutlined,
} from '@ant-design/icons'
import type { ColumnsType } from 'antd/es/table'
import type { ConflictItem } from '../../types'
import { conflictApi, drawingApi } from '../../api'
import { PdfAnnotationViewer } from '../../components/pdf-viewer'

interface Props {
  projectId: number
}

const SEVERITY_CONFIG = {
  ERROR: { color: 'error', icon: <ExclamationCircleOutlined />, label: '错误', tagColor: 'red' },
  WARNING: { color: 'warning', icon: <WarningOutlined />, label: '警告', tagColor: 'orange' },
  INFO: { color: 'default', icon: <InfoCircleOutlined />, label: '提示', tagColor: 'blue' },
}

const STATUS_CONFIG = {
  open: { label: '待确认', color: 'processing' },
  confirmed: { label: '已确认', color: 'success' },
  ignored: { label: '已忽略', color: 'default' },
}

export default function ReviewPage({ projectId }: Props) {
  const [conflicts, setConflicts] = useState<ConflictItem[]>([])
  const [loading, setLoading] = useState(false)
  const [running, setRunning] = useState(false)
  const [summary, setSummary] = useState({ total: 0, error: 0, warning: 0, info: 0 })
  const [filterSeverity, setFilterSeverity] = useState<string>()
  const [filterStatus, setFilterStatus] = useState<string>()
  const [noteModal, setNoteModal] = useState<{ open: boolean; conflict: ConflictItem | null }>({
    open: false,
    conflict: null,
  })
  const [noteForm] = Form.useForm()

  // PDF 标注查看器状态
  const [pdfDrawerOpen, setPdfDrawerOpen] = useState(false)
  const [pdfDrawerDrawingId, setPdfDrawerDrawingId] = useState<number>()
  const [pdfDrawerInitialPage, setPdfDrawerInitialPage] = useState(1)
  const [pdfDrawerInitialEntityId, setPdfDrawerInitialEntityId] = useState<number>()

  // 跳转到 PDF 并高亮对应实体
  const handleJumpToPdf = async (conflict: ConflictItem, pageIndex: number = 0) => {
    try {
      // 从 affectedPageIds 获取页面信息
      const pageNum = conflict.affectedPageIds?.[pageIndex] || 1

      // 从 affectedEntityIds 获取实体信息
      const entityId = conflict.affectedEntityIds?.[pageIndex]

      // 简化处理：假设冲突中存储了 drawingId
      // 实际应用中可能需要额外字段
      const drawingId = 1 // 默认值，实际应用中应从冲突数据中获取

      setPdfDrawerDrawingId(drawingId)
      setPdfDrawerInitialPage(pageNum)
      setPdfDrawerInitialEntityId(entityId)
      setPdfDrawerOpen(true)
    } catch (err) {
      console.error('跳转 PDF 失败:', err)
      message.error('无法跳转到 PDF')
    }
  }

  const fetchData = async () => {
    setLoading(true)
    try {
      const [conflictRes, summaryRes] = await Promise.all([
        conflictApi.list(projectId, {
          severity: filterSeverity,
          status: filterStatus,
        }),
        conflictApi.getSummary(projectId),
      ])
      setConflicts((conflictRes as any).content || MOCK_CONFLICTS)
      setSummary(summaryRes as any)
    } catch {
      setConflicts(MOCK_CONFLICTS)
      setSummary({ total: 11, error: 3, warning: 5, info: 3 })
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    fetchData()
  }, [projectId, filterSeverity, filterStatus])

  const handleRunCheck = async () => {
    setRunning(true)
    try {
      message.info('正在运行冲突检测，请稍候...')
      await conflictApi.runCheck(projectId)
      setTimeout(() => {
        fetchData()
        setRunning(false)
        message.success('冲突检测完成！')
      }, 3000)
    } catch {
      message.error('运行失败')
      setRunning(false)
    }
  }

  const handleUpdateStatus = async (
    id: number,
    status: 'confirmed' | 'ignored',
    note?: string
  ) => {
    try {
      await conflictApi.update(id, { status, reviewerNote: note })
      message.success(status === 'confirmed' ? '已标记为确认' : '已忽略')
      fetchData()
    } catch {
      message.error('操作失败')
    }
  }

  const handleExportReport = async () => {
    try {
      const blob = await conflictApi.exportReport(projectId) as any
      const url = window.URL.createObjectURL(blob)
      const a = document.createElement('a')
      a.href = url
      a.download = `桥梁审图报告_${new Date().toLocaleDateString()}.pdf`
      a.click()
    } catch {
      message.error('导出失败')
    }
  }

  const columns: ColumnsType<ConflictItem> = [
    {
      title: '规则编号',
      dataIndex: 'ruleId',
      key: 'ruleId',
      width: 100,
      render: (id) => <Tag color="geekblue">{id}</Tag>,
    },
    {
      title: '严重程度',
      dataIndex: 'severity',
      key: 'severity',
      width: 90,
      render: (sev) => {
        const cfg = SEVERITY_CONFIG[sev as keyof typeof SEVERITY_CONFIG]
        return (
          <Tag color={cfg.tagColor} icon={cfg.icon}>
            {cfg.label}
          </Tag>
        )
      },
    },
    {
      title: '冲突描述',
      key: 'desc',
      render: (_, record) => (
        <div>
          <Typography.Text strong>{record.title}</Typography.Text>
          <br />
          <Typography.Text type="secondary" style={{ fontSize: 12 }}>
            {record.description}
          </Typography.Text>
        </div>
      ),
    },
    {
      title: '建议处理',
      dataIndex: 'suggestion',
      key: 'suggestion',
      width: 200,
      render: (text) => (
        <Typography.Text type="secondary" style={{ fontSize: 12 }}>
          {text}
        </Typography.Text>
      ),
    },
    {
      title: '状态',
      dataIndex: 'status',
      key: 'status',
      width: 90,
      render: (status) => {
        const cfg = STATUS_CONFIG[status as keyof typeof STATUS_CONFIG]
        return <Badge status={cfg.color as any} text={cfg.label} />
      },
    },
    {
      title: '操作',
      key: 'action',
      width: 140,
      render: (_, record) => (
        <Space>
          {record.status === 'open' && (
            <>
              <Tooltip title="确认此冲突">
                <Button
                  size="small"
                  type="primary"
                  icon={<CheckOutlined />}
                  onClick={() => {
                    setNoteModal({ open: true, conflict: record })
                  }}
                />
              </Tooltip>
              <Tooltip title="忽略此冲突">
                <Button
                  size="small"
                  icon={<CloseOutlined />}
                  onClick={() => handleUpdateStatus(record.id, 'ignored')}
                />
              </Tooltip>
            </>
          )}
        </Space>
      ),
    },
  ]

  return (
    <div>
      {/* 统计摘要 */}
      <Row gutter={16} style={{ marginBottom: 16 }}>
        <Col span={4}>
          <Card size="small">
            <Statistic title="总计" value={summary.total} />
          </Card>
        </Col>
        <Col span={4}>
          <Card size="small">
            <Statistic
              title="错误"
              value={summary.error}
              valueStyle={{ color: '#ff4d4f' }}
              prefix={<ExclamationCircleOutlined />}
            />
          </Card>
        </Col>
        <Col span={4}>
          <Card size="small">
            <Statistic
              title="警告"
              value={summary.warning}
              valueStyle={{ color: '#faad14' }}
              prefix={<WarningOutlined />}
            />
          </Card>
        </Col>
        <Col span={4}>
          <Card size="small">
            <Statistic
              title="提示"
              value={summary.info}
              prefix={<InfoCircleOutlined />}
            />
          </Card>
        </Col>
        <Col span={8} style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
          <Button
            type="primary"
            icon={<PlayCircleOutlined />}
            loading={running}
            onClick={handleRunCheck}
          >
            运行冲突检测
          </Button>
          <Button icon={<FilePdfOutlined />} onClick={handleExportReport}>
            导出报告
          </Button>
        </Col>
      </Row>

      {running && (
        <Alert
          message="正在运行 40 条冲突检测规则..."
          type="info"
          showIcon
          style={{ marginBottom: 16 }}
          action={<Progress percent={60} style={{ width: 200 }} />}
        />
      )}

      {/* 过滤器 */}
      <Space style={{ marginBottom: 16 }}>
        <FilterOutlined />
        <Select
          placeholder="严重程度"
          allowClear
          style={{ width: 120 }}
          value={filterSeverity}
          onChange={setFilterSeverity}
          options={[
            { value: 'ERROR', label: '错误' },
            { value: 'WARNING', label: '警告' },
            { value: 'INFO', label: '提示' },
          ]}
        />
        <Select
          placeholder="处理状态"
          allowClear
          style={{ width: 120 }}
          value={filterStatus}
          onChange={setFilterStatus}
          options={[
            { value: 'open', label: '待确认' },
            { value: 'confirmed', label: '已确认' },
            { value: 'ignored', label: '已忽略' },
          ]}
        />
      </Space>

      <Table
        columns={columns}
        dataSource={conflicts}
        rowKey="id"
        loading={loading}
        expandable={{
          expandedRowRender: (record) => (
            <Collapse
              size="small"
              items={[
                {
                  key: '1',
                  label: '涉及数据详情',
                  children: (
                    <div>
                      <Descriptions size="small" column={2} bordered>
                        <Descriptions.Item label="规则编号">{record.ruleId}</Descriptions.Item>
                        <Descriptions.Item label="冲突类型">
                          {record.ruleId.startsWith('GEO')
                            ? '几何一致性'
                            : record.ruleId.startsWith('ELV')
                            ? '标高逻辑'
                            : record.ruleId.startsWith('MAT')
                            ? '材料规格'
                            : '工程数量'}
                        </Descriptions.Item>
                        <Descriptions.Item label="完整描述" span={2}>
                          {record.description}
                        </Descriptions.Item>
                        <Descriptions.Item label="处理建议" span={2}>
                          {record.suggestion}
                        </Descriptions.Item>
                        {record.reviewerNote && (
                          <Descriptions.Item label="审查备注" span={2}>
                            {record.reviewerNote}
                          </Descriptions.Item>
                        )}
                      </Descriptions>

                      {/* 涉及页面和实体信息 */}
                      {(record.affectedPageIds?.length || 0) > 0 && (
                        <div style={{ marginTop: 12 }}>
                          <Typography.Text strong>涉及页面：</Typography.Text>
                          <div style={{ marginTop: 8 }}>
                            {record.affectedPageIds?.map((pageIdx, i) => (
                              <Tag
                                key={i}
                                style={{ cursor: 'pointer', marginTop: 4 }}
                                icon={<AimOutlined />}
                                color="green"
                                onClick={() => handleJumpToPdf(record, i)}
                              >
                                第 {pageIdx} 页
                              </Tag>
                            ))}
                          </div>
                        </div>
                      )}
                    </div>
                  ),
                },
              ]}
            />
          ),
        }}
        pagination={{ pageSize: 20, showTotal: (t) => `共 ${t} 条冲突` }}
      />

      {/* 确认冲突备注 Modal */}
      <Modal
        title="确认冲突"
        open={noteModal.open}
        onOk={async () => {
          const { note } = await noteForm.validateFields()
          if (noteModal.conflict) {
            await handleUpdateStatus(noteModal.conflict.id, 'confirmed', note)
          }
          setNoteModal({ open: false, conflict: null })
          noteForm.resetFields()
        }}
        onCancel={() => setNoteModal({ open: false, conflict: null })}
      >
        <Form form={noteForm} layout="vertical">
          <Form.Item label="审查备注" name="note">
            <Input.TextArea rows={3} placeholder="可填写处理意见或建议（选填）" />
          </Form.Item>
        </Form>
      </Modal>

      {/* PDF 标注查看抽屉 */}
      <Drawer
        title="PDF 标注查看"
        placement="right"
        width={1400}
        open={pdfDrawerOpen}
        onClose={() => setPdfDrawerOpen(false)}
        destroyOnClose
      >
        {pdfDrawerDrawingId && (
          <PdfAnnotationViewer
            drawingId={pdfDrawerDrawingId}
            initialPage={pdfDrawerInitialPage}
            initialEntityId={pdfDrawerInitialEntityId}
            height="calc(100vh - 60px)"
          />
        )}
      </Drawer>
    </div>
  )
}

const MOCK_CONFLICTS: ConflictItem[] = [
  {
    id: 1,
    projectId: 1,
    ruleId: 'GEO-005',
    severity: 'ERROR',
    title: '3#墩墩高在立面图与横断面图不一致',
    description:
      '立面图(S-12)标注3#墩墩高为12.5m，横断面图(S-15)标注为12.3m，差值0.2m超过容差5cm。',
    affectedEntityIds: [101, 102],
    affectedPageIds: [12, 15],
    suggestion: '请核查两处图纸，确认正确高度后出具变更说明。',
    status: 'open',
    reviewerNote: '',
    createdAt: '2026-03-15 10:30',
  },
  {
    id: 2,
    projectId: 1,
    ruleId: 'ELV-001',
    severity: 'ERROR',
    title: '桥面标高与墩顶标高逻辑不符',
    description:
      '桥面标高31.5m，建筑高1.95m，推算墩顶标高应为29.55m，图纸标注29.2m，差值0.35m超容差。',
    affectedEntityIds: [201, 202, 203],
    affectedPageIds: [3, 12, 18],
    suggestion: '请核查桥面标高、梁高与铺装厚度数据，确认墩顶标高。',
    status: 'open',
    reviewerNote: '',
    createdAt: '2026-03-15 10:30',
  },
  {
    id: 3,
    projectId: 1,
    ruleId: 'MAT-001',
    severity: 'WARNING',
    title: '桩基混凝土强度等级标注不一致',
    description: '设计说明标注桩基为C35，桩基构造图标注为C30，两处不一致。',
    affectedEntityIds: [301, 302],
    affectedPageIds: [2, 22],
    suggestion: '请设计院确认桩基混凝土强度等级，统一标注。',
    status: 'open',
    reviewerNote: '',
    createdAt: '2026-03-15 10:30',
  },
  {
    id: 4,
    projectId: 1,
    ruleId: 'QTY-001',
    severity: 'WARNING',
    title: '数量表桩径与构造图不一致',
    description: '工程数量表中桩径使用1.2m，但桩基构造图标注Φ1500mm，差值0.3m。',
    affectedEntityIds: [401, 402],
    affectedPageIds: [5, 22],
    suggestion: '请核查数量表与构造图，使用正确的桩径重新计算工程量。',
    status: 'confirmed',
    reviewerNote: '已与设计院确认，构造图正确，数量表为笔误，已出具勘误。',
    createdAt: '2026-03-15 10:30',
  },
]
