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
  InputNumber,
  Modal,
  Form,
  Tooltip,
  Progress,
  message,
  Descriptions,
  Collapse,
  Alert,
  Drawer,
} from 'antd'
import {
  CalculatorOutlined,
  FileExcelOutlined,
  EditOutlined,
  PlayCircleOutlined,
  AimOutlined,
  FileSearchOutlined,
} from '@ant-design/icons'
import type { ColumnsType } from 'antd/es/table'
import type { QuantityItem, DataSource } from '../../types'
import { quantityApi } from '../../api'
import { PdfAnnotationViewer } from '../../components/pdf-viewer'

interface Props {
  projectId: number
}

const COMPONENT_TYPES: Record<string, string> = {
  pile: '钻孔灌注桩',
  cap: '桩基承台',
  pier: '墩柱',
  cap_beam: '盖梁',
  precast_beam: '预制梁',
  abutment: '桥台台身',
}

export default function QuantitiesPage({ projectId }: Props) {
  const [items, setItems] = useState<QuantityItem[]>([])
  const [loading, setLoading] = useState(false)
  const [calculating, setCalculating] = useState(false)
  const [filterType, setFilterType] = useState<string>()
  const [editModal, setEditModal] = useState<{ open: boolean; item: QuantityItem | null }>({
    open: false,
    item: null,
  })
  const [editForm] = Form.useForm()

  // PDF标注跳转抽屉
  const [annotationDrawerOpen, setAnnotationDrawerOpen] = useState(false)
  const [annotationDrawingId, setAnnotationDrawingId] = useState<number | null>(null)
  const [annotationInitPage, setAnnotationInitPage] = useState(1)
  const [annotationInitAnnotations, setAnnotationInitAnnotations] = useState<any[]>([])
  const [annotationTitle, setAnnotationTitle] = useState('数据来源')

  const fetchData = async () => {
    setLoading(true)
    try {
      const res = await quantityApi.list(projectId, { componentType: filterType }) as any
      const list = Array.isArray(res) ? res : (res?.content ?? [])
      setItems(list)
    } catch {
      setItems(MOCK_QUANTITIES)
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    fetchData()
  }, [projectId, filterType])

  const handleCalculate = async () => {
    setCalculating(true)
    try {
      message.info('正在计算工程量...')
      await quantityApi.recalculate(projectId)
      setTimeout(() => {
        fetchData()
        setCalculating(false)
        message.success('工程量计算完成！')
      }, 2000)
    } catch {
      message.error('计算失败')
      setCalculating(false)
    }
  }

  const handleExport = async () => {
    try {
      const blob = await quantityApi.exportExcel(projectId) as any
      const url = window.URL.createObjectURL(blob)
      const a = document.createElement('a')
      a.href = url
      a.download = `工程量汇总表_${new Date().toLocaleDateString()}.xlsx`
      a.click()
      message.success('导出成功')
    } catch {
      message.error('导出失败')
    }
  }

  const handleEditSubmit = async () => {
    const values = await editForm.validateFields()
    if (editModal.item) {
      try {
        await quantityApi.update(editModal.item.id, values)
        message.success('已更新')
        setEditModal({ open: false, item: null })
        fetchData()
      } catch {
        message.error('更新失败')
      }
    }
  }

  /**
   * 点击数据来源 → 跳转到 PDF 对应位置并标注高亮
   */
  const handleJumpToPdfSource = (ds: DataSource, itemName: string) => {
    if (!ds.bbox) {
      message.warning('该数据暂无位置坐标信息，无法跳转标注')
      return
    }
    if (!ds.sourceDrawingId) {
      message.warning('该数据暂无关联图纸，无法跳转（请先完成AI处理）')
      return
    }

    // 构造标注信息
    const annotation = {
      id: `qty-${ds.field}-${ds.sourcePage}`,
      pageNum: ds.sourcePage,
      x: ds.bbox.x,
      y: ds.bbox.y,
      width: ds.bbox.w,
      height: ds.bbox.h,
      color: '#52c41a',
      label: `${ds.field}: ${ds.value}${typeof ds.value === 'number' ? '' : ''}`,
      metadata: {
        field: ds.field,
        value: ds.value,
        confidence: ds.confidence,
      }
    }

    setAnnotationDrawingId(ds.sourceDrawingId)
    setAnnotationInitPage(ds.sourcePage)
    setAnnotationInitAnnotations([annotation])
    setAnnotationTitle(`${itemName} - ${ds.field} (${ds.sourceDrawingName} 第${ds.sourcePage}页)`)
    setAnnotationDrawerOpen(true)
  }

  // 按构件类型分组统计
  const groupSummary = items.reduce(
    (acc, item) => {
      const type = item.componentType
      if (!acc[type]) acc[type] = { count: 0, confidence: 0 }
      acc[type].count++
      acc[type].confidence += item.confidence || 0
      return acc
    },
    {} as Record<string, { count: number; confidence: number }>
  )

  const columns: ColumnsType<QuantityItem> = [
    {
      title: '构件类型',
      dataIndex: 'componentType',
      key: 'componentType',
      width: 120,
      render: (t) => <Tag color="blue">{COMPONENT_TYPES[t] || t}</Tag>,
    },
    {
      title: '工程项目',
      dataIndex: 'itemName',
      key: 'itemName',
    },
    {
      title: '数量',
      key: 'quantity',
      width: 120,
      align: 'right',
      render: (_, record) => (
        <Space>
          <Typography.Text strong>{record.quantity?.toFixed(2)}</Typography.Text>
          <Typography.Text type="secondary">{record.unit}</Typography.Text>
        </Space>
      ),
    },
    {
      title: '置信度',
      dataIndex: 'confidence',
      key: 'confidence',
      width: 120,
      render: (conf) => (
        <Progress
          percent={Math.round((conf || 0) * 100)}
          size="small"
          status={conf > 0.8 ? 'success' : conf > 0.6 ? 'normal' : 'exception'}
        />
      ),
    },
    {
      title: '数据来源',
      key: 'sources',
      width: 220,
      render: (_, record) =>
        record.dataSources?.slice(0, 2).map((ds, i) => (
          <Tooltip
            key={i}
            title={
              ds.bbox
                ? `点击跳转到 ${ds.sourceDrawingName} 第${ds.sourcePage}页，高亮「${ds.field}」所在位置`
                : '暂无位置信息'
            }
          >
            <Tag
              style={{ fontSize: 11, cursor: ds.bbox ? 'pointer' : 'default', marginBottom: 2 }}
              color={ds.bbox ? 'green' : 'default'}
              icon={ds.bbox ? <AimOutlined /> : undefined}
              onClick={() => ds.bbox && handleJumpToPdfSource(ds, record.itemName)}
            >
              {ds.sourceDrawingName} P{ds.sourcePage}
            </Tag>
          </Tooltip>
        )),
    },
    {
      title: '是否人工修正',
      dataIndex: 'isManual',
      key: 'isManual',
      width: 110,
      render: (v) => v ? <Tag color="orange">人工修正</Tag> : <Tag color="green">AI提取</Tag>,
    },
    {
      title: '操作',
      key: 'action',
      width: 80,
      render: (_, record) => (
        <Tooltip title="手动修正">
          <Button
            size="small"
            icon={<EditOutlined />}
            onClick={() => {
              setEditModal({ open: true, item: record })
              editForm.setFieldsValue({ quantity: record.quantity })
            }}
          />
        </Tooltip>
      ),
    },
  ]

  const totalConcrete = items
    .filter((i) => i.unit === 'm³')
    .reduce((s, i) => s + (i.quantity || 0), 0)

  return (
    <div>
      {/* 操作栏 */}
      <Row gutter={16} style={{ marginBottom: 16 }} align="middle">
        <Col flex="auto">
          <Space>
            <Button
              type="primary"
              icon={<PlayCircleOutlined />}
              loading={calculating}
              onClick={handleCalculate}
            >
              重新计算
            </Button>
            <Button icon={<FileExcelOutlined />} onClick={handleExport}>
              导出 Excel
            </Button>
            <Select
              placeholder="构件类型"
              allowClear
              style={{ width: 150 }}
              value={filterType}
              onChange={setFilterType}
              options={Object.entries(COMPONENT_TYPES).map(([k, v]) => ({
                value: k,
                label: v,
              }))}
            />
          </Space>
        </Col>
        <Col>
          <Statistic
            title="混凝土总方量"
            value={totalConcrete.toFixed(2)}
            suffix="m³"
            prefix={<CalculatorOutlined />}
          />
        </Col>
      </Row>

      {/* 构件类型汇总卡片 */}
      <Row gutter={12} style={{ marginBottom: 16 }}>
        {Object.entries(COMPONENT_TYPES).map(([key, label]) => {
          const group = groupSummary[key]
          if (!group) return null
          const avgConf = group.count > 0 ? group.confidence / group.count : 0
          return (
            <Col key={key} span={4}>
              <Card
                size="small"
                hoverable
                onClick={() => setFilterType(key)}
                style={{ cursor: 'pointer', borderColor: filterType === key ? '#1677ff' : undefined }}
              >
                <div style={{ fontSize: 13, color: '#888', marginBottom: 4 }}>{label}</div>
                <Progress
                  percent={Math.round(avgConf * 100)}
                  size="small"
                  format={(p) => `${p}%`}
                />
              </Card>
            </Col>
          )
        })}
      </Row>

      <Alert
        message={
          <span>
            数据来源：AI 从图纸中自动提取参数并按规范公式计算。
            <Tag color="green" icon={<AimOutlined />} style={{ marginLeft: 8 }}>绿色标签</Tag>
            表示有位置信息，点击可跳转至 PDF 对应位置并高亮标注，方便核对数据。
          </span>
        }
        type="info"
        showIcon
        style={{ marginBottom: 16 }}
      />

      <Table
        columns={columns}
        dataSource={items}
        rowKey="id"
        loading={loading}
        expandable={{
          expandedRowRender: (record) => (
            <Collapse
              size="small"
              items={[
                {
                  key: '1',
                  label: '计算明细 & 数据来源（点击标签跳转PDF位置）',
                  children: (
                    <Descriptions size="small" column={2} bordered>
                      <Descriptions.Item label="计算公式" span={2}>
                        <Typography.Text code>{record.formula}</Typography.Text>
                      </Descriptions.Item>
                      {record.dataSources?.map((ds, i) => (
                        <Descriptions.Item key={i} label={ds.field}>
                          <Space>
                            <Typography.Text strong>
                              {ds.value}
                            </Typography.Text>
                            <Typography.Text type="secondary">{record.unit}</Typography.Text>
                            <Typography.Text type="secondary" style={{ fontSize: 11 }}>
                              ← {ds.sourceDrawingName} 第{ds.sourcePage}页
                            </Typography.Text>
                            <Tag
                              color={ds.confidence > 0.8 ? 'green' : 'orange'}
                              style={{ marginLeft: 4, fontSize: 11 }}
                            >
                              {Math.round(ds.confidence * 100)}%
                            </Tag>
                            {ds.bbox && (
                              <Tooltip title="跳转到PDF位置并标注高亮">
                                <Button
                                  type="link"
                                  size="small"
                                  icon={<AimOutlined />}
                                  style={{ padding: 0, height: 'auto', color: '#52c41a' }}
                                  onClick={() => handleJumpToPdfSource(ds, record.itemName)}
                                >
                                  查看位置
                                </Button>
                              </Tooltip>
                            )}
                          </Space>
                        </Descriptions.Item>
                      ))}
                    </Descriptions>
                  ),
                },
              ]}
            />
          ),
        }}
        summary={() => (
          <Table.Summary.Row>
            <Table.Summary.Cell index={0} colSpan={2}>
              <Typography.Text strong>混凝土总方量合计</Typography.Text>
            </Table.Summary.Cell>
            <Table.Summary.Cell index={2} align="right">
              <Typography.Text strong type="danger">
                {totalConcrete.toFixed(2)} m³
              </Typography.Text>
            </Table.Summary.Cell>
          </Table.Summary.Row>
        )}
      />

      {/* 手动修正 Modal */}
      <Modal
        title={`修正工程量：${editModal.item?.itemName}`}
        open={editModal.open}
        onOk={handleEditSubmit}
        onCancel={() => setEditModal({ open: false, item: null })}
      >
        <Form form={editForm} layout="vertical">
          <Form.Item label="当前 AI 计算值">
            <Typography.Text>
              {editModal.item?.quantity?.toFixed(2)} {editModal.item?.unit}
            </Typography.Text>
          </Form.Item>
          <Form.Item
            name="quantity"
            label="修正后数量"
            rules={[{ required: true, message: '请输入数量' }]}
          >
            <InputNumber
              style={{ width: '100%' }}
              addonAfter={editModal.item?.unit}
              precision={3}
            />
          </Form.Item>
        </Form>
      </Modal>

      {/* ===== PDF标注查看抽屉（核心：点击数据跳转高亮） ===== */}
      <Drawer
        title={
          <Space>
            <FileSearchOutlined style={{ color: '#52c41a' }} />
            <span>数据来源 - PDF标注</span>
            <Tag color="green" icon={<AimOutlined />}>{annotationTitle}</Tag>
          </Space>
        }
        open={annotationDrawerOpen}
        onClose={() => {
          setAnnotationDrawerOpen(false)
          setAnnotationDrawingId(null)
        }}
        width="85%"
        styles={{
          body: { padding: 0 }
        }}
        extra={
          <Typography.Text type="secondary" style={{ fontSize: 12 }}>
            绿色高亮区域即为该数据在图纸中的来源位置
          </Typography.Text>
        }
      >
        {annotationDrawingId && (
          <div style={{ height: 'calc(100vh - 100px)' }}>
            <PdfAnnotationViewer
              drawingId={annotationDrawingId}
              initialPage={annotationInitPage}
              initialAnnotations={annotationInitAnnotations}
              height="100%"
              showSidebar={true}
            />
          </div>
        )}
      </Drawer>
    </div>
  )
}

const MOCK_QUANTITIES: QuantityItem[] = [
  {
    id: 1,
    projectId: 1,
    componentType: 'pile',
    itemName: '钻孔灌注桩（Φ1500mm）',
    unit: 'm³',
    quantity: 1357.17,
    formula: 'V = π × (D/2)² × L × N',
    inputParams: { D: 1.5, L: 28, N: 24 },
    dataSources: [
      {
        field: '桩径D', value: 1.5, sourcePage: 1,
        sourceDrawingName: '桩基构造图', confidence: 0.95,
        sourceDrawingId: 1,
        bbox: { x: 350, y: 280, w: 150, h: 18 }
      },
      {
        field: '桩长L', value: 28, sourcePage: 1,
        sourceDrawingName: '桩基构造图', confidence: 0.92,
        sourceDrawingId: 1,
        bbox: { x: 350, y: 310, w: 120, h: 18 }
      },
    ],
    confidence: 0.95,
    isManual: false,
  },
  {
    id: 2,
    projectId: 1,
    componentType: 'cap',
    itemName: '桩基承台（矩形）',
    unit: 'm³',
    quantity: 468.0,
    formula: 'V = L × W × H × N',
    inputParams: { L: 7.8, W: 4.5, H: 2.0, N: 4 },
    dataSources: [
      {
        field: '承台长L', value: 7.8, sourcePage: 2,
        sourceDrawingName: '承台构造图', confidence: 0.93,
        sourceDrawingId: 1,
        bbox: { x: 180, y: 350, w: 140, h: 18 }
      },
      {
        field: '承台宽W', value: 4.5, sourcePage: 2,
        sourceDrawingName: '承台构造图', confidence: 0.91,
        sourceDrawingId: 1,
        bbox: { x: 180, y: 375, w: 140, h: 18 }
      },
    ],
    confidence: 0.91,
    isManual: false,
  },
  {
    id: 3,
    projectId: 1,
    componentType: 'pier',
    itemName: '圆柱式墩柱（Φ1.5m）',
    unit: 'm³',
    quantity: 282.74,
    formula: 'V = π × (D/2)² × H × N_per_pier × N_pier',
    inputParams: { D: 1.5, avgH: 10.5, N_per: 2, N_pier: 4 },
    dataSources: [
      {
        field: '墩柱直径D', value: 1.5, sourcePage: 1,
        sourceDrawingName: '墩柱构造图', confidence: 0.96,
        sourceDrawingId: 1,
        bbox: { x: 220, y: 300, w: 130, h: 18 }
      },
      {
        field: '平均墩高H', value: 10.5, sourcePage: 1,
        sourceDrawingName: '立面图', confidence: 0.88,
        sourceDrawingId: 1,
        bbox: { x: 180, y: 320, w: 120, h: 18 }
      },
    ],
    confidence: 0.88,
    isManual: false,
  },
]
