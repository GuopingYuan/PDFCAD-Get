import { useState, useEffect, useRef } from 'react'
import {
  Button,
  Card,
  Table,
  Space,
  Tag,
  Upload,
  Modal,
  Form,
  Input,
  Progress,
  message,
  notification,
  Tooltip,
  Popconfirm,
  Typography,
  Row,
  Col,
  Alert,
  Spin,
  Drawer,
  Tabs,
  Badge,
  Empty,
} from 'antd'
import {
  UploadOutlined,
  PlayCircleOutlined,
  DeleteOutlined,
  EyeOutlined,
  FileTextOutlined,
  CheckCircleOutlined,
  LoadingOutlined,
  ExclamationCircleOutlined,
  ClockCircleOutlined,
  FileSearchOutlined,
} from '@ant-design/icons'
import type { ColumnsType } from 'antd/es/table'
import type { DrawingSet, Drawing, DrawingPage } from '../../types'
import { drawingSetApi, drawingApi } from '../../api'
import { PdfAnnotationViewer } from '../../components/pdf-viewer'

const { Text } = Typography
const { Dragger } = Upload

interface Props {
  projectId: number
}

const STATUS_MAP: Record<string, { color: string; icon: React.ReactNode; text: string }> = {
  // 小写（前端约定）
  pending: { color: 'default', icon: <ClockCircleOutlined />, text: '待处理' },
  processing: { color: 'processing', icon: <LoadingOutlined />, text: '处理中' },
  done: { color: 'success', icon: <CheckCircleOutlined />, text: '已完成' },
  failed: { color: 'error', icon: <ExclamationCircleOutlined />, text: '失败' },
  // 大写兼容（后端有时返回大写枚举）
  PENDING: { color: 'default', icon: <ClockCircleOutlined />, text: '待处理' },
  PROCESSING: { color: 'processing', icon: <LoadingOutlined />, text: '处理中' },
  DONE: { color: 'success', icon: <CheckCircleOutlined />, text: '已完成' },
  FAILED: { color: 'error', icon: <ExclamationCircleOutlined />, text: '失败' },
  COMPLETED: { color: 'success', icon: <CheckCircleOutlined />, text: '已完成' },
}
const DEFAULT_STATUS = { color: 'default', icon: <ClockCircleOutlined />, text: '未知' }

const CATEGORY_MAP: Record<string, string> = {
  general: '总体',
  superstructure: '上部结构',
  substructure: '下部结构',
  foundation: '基础',
  accessory: '附属工程',
}

export default function DrawingSetPage({ projectId }: Props) {
  const [drawingSets, setDrawingSets] = useState<DrawingSet[]>([])
  const [loading, setLoading] = useState(false)
  const [createModalOpen, setCreateModalOpen] = useState(false)
  const [uploadModalOpen, setUploadModalOpen] = useState(false)
  const [currentSetId, setCurrentSetId] = useState<number | null>(null)
  const [uploadFiles, setUploadFiles] = useState<File[]>([])
  const [uploading, setUploading] = useState(false)
  const [uploadProgress, setUploadProgress] = useState(0)

  // PDF预览抽屉状态
  const [pdfDrawerOpen, setPdfDrawerOpen] = useState(false)
  const [activeDrawing, setActiveDrawing] = useState<Drawing | null>(null)
  const [activeDrawerTab, setActiveDrawerTab] = useState('pdf')

  // 页面列表
  const [pages, setPages] = useState<DrawingPage[]>([])
  const [pagesLoading, setPagesLoading] = useState(false)

  const [form] = Form.useForm()
  const pollingRef = useRef<ReturnType<typeof setInterval>>()

  const fetchSets = async () => {
    setLoading(true)
    try {
      const res = await drawingSetApi.list(projectId)
      setDrawingSets(res as any)
    } catch {
      setDrawingSets(MOCK_SETS)
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    fetchSets()
    return () => {
      if (pollingRef.current) clearInterval(pollingRef.current)
    }
  }, [projectId])

  const handleCreateSet = async () => {
    const values = await form.validateFields()
    try {
      await drawingSetApi.create(projectId, values)
      message.success('图纸集创建成功')
      setCreateModalOpen(false)
      fetchSets()
    } catch {
      message.error('创建失败')
    }
  }

  const handleUpload = async () => {
    if (!currentSetId || uploadFiles.length === 0) return
    setUploading(true)
    try {
      await drawingSetApi.uploadDrawings(currentSetId, uploadFiles, setUploadProgress)
      message.success(`成功上传 ${uploadFiles.length} 个文件`)
      setUploadModalOpen(false)
      setUploadFiles([])
      fetchSets()
    } catch {
      message.error('上传失败')
    } finally {
      setUploading(false)
      setUploadProgress(0)
    }
  }

  const handleStartProcess = async (setId: number) => {
    try {
      await drawingSetApi.startProcess(setId)
      message.info('已开始处理，请稍候…')
      setDrawingSets(prev =>
        prev.map(s => s.id === setId ? { ...s, processStatus: 'processing' as const, processProgress: 0 } : s)
      )
      pollingRef.current = setInterval(async () => {
        try {
          const status = await drawingSetApi.getTaskStatus(setId) as any
          const s = (status.status as string)?.toUpperCase()
          const progress = status.progress ?? 0
          setDrawingSets(prev =>
            prev.map(ds => ds.id === setId
              ? { ...ds, processStatus: status.status, processProgress: progress }
              : ds
            )
          )
          if (s === 'COMPLETED' || s === 'DONE') {
            clearInterval(pollingRef.current)
            await fetchSets()
            notification.success({
              message: '处理完成',
              description: '图纸已成功处理，可在「智能审图」和「工程量」中查看结果。',
              duration: 5,
            })
          } else if (s === 'FAILED') {
            clearInterval(pollingRef.current)
            await fetchSets()
            notification.error({
              message: '处理失败',
              description: status.message || '图纸处理过程中发生错误，请重试。',
              duration: 0,
            })
          }
        } catch {
          clearInterval(pollingRef.current)
        }
      }, 3000)
    } catch {
      message.error('启动处理失败')
    }
  }

  // 打开PDF预览抽屉
  const handleViewDrawing = async (drawing: Drawing) => {
    setActiveDrawing(drawing)
    setPdfDrawerOpen(true)
    setActiveDrawerTab('pdf')
    // 加载页面列表
    setPagesLoading(true)
    try {
      const res = await drawingApi.getPages(drawing.id)
      setPages(res as any)
    } catch {
      setPages(MOCK_PAGES)
    } finally {
      setPagesLoading(false)
    }
  }

  const setColumns: ColumnsType<DrawingSet> = [
    {
      title: '图纸集名称',
      dataIndex: 'name',
      key: 'name',
    },
    {
      title: '状态',
      dataIndex: 'processStatus',
      key: 'processStatus',
      render: (status, record) => {
        const s = STATUS_MAP[status as string] ?? DEFAULT_STATUS
        const isProcessing = (status as string)?.toUpperCase() === 'PROCESSING'
        return (
          <Space direction="vertical" size={2}>
            <Tag color={s.color} icon={s.icon}>
              {s.text}
            </Tag>
            {isProcessing && (
              <Progress
                percent={record.processProgress ?? 0}
                size="small"
                style={{ width: 120 }}
              />
            )}
          </Space>
        )
      },
    },
    {
      title: '图纸数',
      dataIndex: 'drawingCount',
      key: 'drawingCount',
      align: 'center',
      render: (c) => (c != null ? `${c} 份` : '-'),
    },
    {
      title: '总页数',
      dataIndex: 'pageCount',
      key: 'pageCount',
      align: 'center',
      render: (c) => (c != null ? `${c} 页` : '-'),
    },
    {
      title: '上传时间',
      dataIndex: 'uploadAt',
      key: 'uploadAt',
      width: 160,
      render: (v) => v ? new Date(v).toLocaleString('zh-CN', { hour12: false }) : '-',
    },
    {
      title: '操作',
      key: 'action',
      width: 200,
      render: (_, record) => (
        <Space>
          <Tooltip title="上传图纸">
            <Button
              size="small"
              icon={<UploadOutlined />}
              onClick={() => {
                setCurrentSetId(record.id)
                setUploadModalOpen(true)
              }}
            >
              上传
            </Button>
          </Tooltip>
          <Tooltip title="开始AI处理">
            <Button
              size="small"
              type="primary"
              icon={<PlayCircleOutlined />}
              disabled={record.drawingCount === 0}
              onClick={() => handleStartProcess(record.id)}
            >
              处理
            </Button>
          </Tooltip>
          <Popconfirm title="确认删除此图纸集？" onConfirm={() => {}}>
            <Button size="small" danger icon={<DeleteOutlined />} />
          </Popconfirm>
        </Space>
      ),
    },
  ]

  return (
    <div>
      <div style={{ marginBottom: 16, display: 'flex', justifyContent: 'space-between' }}>
        <Alert
          message="支持矢量 PDF（精度更高）和扫描 PDF（需 OCR 识别）。上传后点击「处理」启动AI识别，处理完成可点击「预览」查看识别结果并标注。"
          type="info"
          showIcon
          style={{ flex: 1, marginRight: 16 }}
        />
        <Button
          type="primary"
          icon={<FileTextOutlined />}
          onClick={() => {
            form.resetFields()
            setCreateModalOpen(true)
          }}
        >
          新建图纸集
        </Button>
      </div>

      <Table
        columns={setColumns}
        dataSource={drawingSets}
        rowKey="id"
        loading={loading}
        expandable={{
          expandedRowRender: (set) => <DrawingsSubTable setId={set.id} onViewDrawing={handleViewDrawing} />,
        }}
      />

      {/* 新建图纸集 Modal */}
      <Modal
        title="新建图纸集"
        open={createModalOpen}
        onOk={handleCreateSet}
        onCancel={() => setCreateModalOpen(false)}
      >
        <Form form={form} layout="vertical">
          <Form.Item
            name="name"
            label="图纸集名称"
            rules={[{ required: true }]}
          >
            <Input placeholder="如：桥梁施工图第一版" />
          </Form.Item>
        </Form>
      </Modal>

      {/* 上传图纸 Modal */}
      <Modal
        title="上传图纸文件"
        open={uploadModalOpen}
        onOk={handleUpload}
        onCancel={() => setUploadModalOpen(false)}
        okText="开始上传"
        okButtonProps={{ loading: uploading }}
        width={600}
      >
        <Dragger
          multiple
          accept=".pdf"
          fileList={uploadFiles.map((f, i) => ({
            uid: String(i),
            name: f.name,
            status: 'done',
          }))}
          beforeUpload={(file) => {
            setUploadFiles((prev) => [...prev, file])
            return false
          }}
          onRemove={(file) => {
            const index = Number(file.uid)
            setUploadFiles((prev) => prev.filter((_, i) => i !== index))
          }}
        >
          <p className="ant-upload-drag-icon">
            <UploadOutlined />
          </p>
          <p>点击或拖拽 PDF 文件到此处上传</p>
          <p style={{ color: '#888' }}>支持矢量 PDF 和扫描 PDF，单次最多 100 个文件</p>
        </Dragger>
        {uploading && (
          <Progress percent={uploadProgress} style={{ marginTop: 16 }} />
        )}
      </Modal>

      {/* ===== PDF预览+识别数据抽屉 ===== */}
      <Drawer
        title={
          <Space>
            <FileSearchOutlined />
            <span>{activeDrawing?.titleBlock?.drawingName || activeDrawing?.filename || '图纸预览'}</span>
            {activeDrawing?.titleBlock?.drawingNumber && (
              <Tag color="blue">{activeDrawing.titleBlock.drawingNumber}</Tag>
            )}
          </Space>
        }
        open={pdfDrawerOpen}
        onClose={() => { setPdfDrawerOpen(false); setActiveDrawing(null) }}
        width="90%"
        styles={{
          body: { padding: 0, display: 'flex', flexDirection: 'column', height: '100%' }
        }}
        extra={
          <Space>
            <Text type="secondary" style={{ fontSize: 12 }}>
              提示：点击右侧数据项可在PDF上高亮标注对应位置
            </Text>
          </Space>
        }
      >
        {activeDrawing && (
          <Tabs
            activeKey={activeDrawerTab}
            onChange={setActiveDrawerTab}
            style={{ flex: 1, display: 'flex', flexDirection: 'column' }}
            tabBarStyle={{ padding: '0 16px', marginBottom: 0 }}
            items={[
              {
                key: 'pdf',
                label: (
                  <Space>
                    <EyeOutlined />
                    PDF预览 + 识别标注
                    <Tag color="blue" style={{ fontSize: 10 }}>核心功能</Tag>
                  </Space>
                ),
                children: (
                  <div style={{ height: 'calc(100vh - 150px)' }}>
                    <PdfAnnotationViewer
                      drawingId={activeDrawing.id}
                      drawingName={activeDrawing.titleBlock?.drawingName || activeDrawing.filename}
                      height="100%"
                      showSidebar={true}
                    />
                  </div>
                ),
              },
              {
                key: 'pages',
                label: (
                  <Space>
                    <FileTextOutlined />
                    页面列表
                    {pages.length > 0 && <Badge count={pages.length} size="small" />}
                  </Space>
                ),
                children: (
                  <div style={{ padding: 16 }}>
                    {pagesLoading ? (
                      <div style={{ textAlign: 'center', padding: 40 }}><Spin /></div>
                    ) : pages.length === 0 ? (
                      <Empty description="暂无页面数据（请先处理图纸）" />
                    ) : (
                      <Row gutter={[12, 12]}>
                        {pages.map((page) => (
                          <Col key={page.id} span={4}>
                            <Card
                              hoverable
                              size="small"
                              style={{ cursor: 'pointer' }}
                              onClick={() => {
                                setActiveDrawerTab('pdf')
                              }}
                            >
                              <div style={{
                                height: 80, background: '#f5f5f5',
                                display: 'flex', alignItems: 'center', justifyContent: 'center',
                                marginBottom: 8, fontSize: 24, color: '#ccc'
                              }}>
                                📄
                              </div>
                              <Card.Meta
                                title={<Text style={{ fontSize: 12 }}>第 {page.pageNumber} 页</Text>}
                                description={
                                  <Tag
                                    color={
                                      page.confidence > 0.8
                                        ? 'green'
                                        : page.confidence > 0.6
                                        ? 'orange'
                                        : 'red'
                                    }
                                    style={{ fontSize: 10 }}
                                  >
                                    置信度 {Math.round((page.confidence || 0) * 100)}%
                                  </Tag>
                                }
                              />
                            </Card>
                          </Col>
                        ))}
                      </Row>
                    )}
                  </div>
                ),
              },
            ]}
          />
        )}
      </Drawer>
    </div>
  )
}

// ===== 图纸子表 =====
function DrawingsSubTable({
  setId,
  onViewDrawing,
}: {
  setId: number
  onViewDrawing: (d: Drawing) => void
}) {
  const [drawings, setDrawings] = useState<Drawing[]>([])
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    drawingApi
      .list(setId)
      .then((res) => setDrawings(res as any))
      .catch(() => setDrawings(MOCK_DRAWINGS))
      .finally(() => setLoading(false))
  }, [setId])

  if (loading) return <Spin />

  if (drawings.length === 0) {
    return <Empty description="暂无图纸，请先上传PDF文件" image={Empty.PRESENTED_IMAGE_SIMPLE} />
  }

  return (
    <Table
      columns={[
        {
          title: '文件名', dataIndex: 'filename', key: 'filename',
          render: (text) => <Space><FileTextOutlined style={{ color: '#1677ff' }} />{text}</Space>
        },
        {
          title: '图名', key: 'name',
          render: (_, r) => r.titleBlock?.drawingName || '-',
        },
        { title: '图号', key: 'num', render: (_, r) => r.titleBlock?.drawingNumber || '-' },
        {
          title: '分册', dataIndex: 'category',
          render: (c) => <Tag>{CATEGORY_MAP[c] || c}</Tag>,
        },
        {
          title: '类型', dataIndex: 'pdfType',
          render: (t) => (
            <Tag color={t === 'vector' ? 'blue' : 'orange'}>
              {t === 'vector' ? '矢量PDF' : '扫描PDF'}
            </Tag>
          ),
        },
        {
          title: '页数', dataIndex: 'pageCount', align: 'center' as const,
          render: (c) => c > 0 ? `${c} 页` : '-',
        },
        {
          title: '操作', key: 'action', width: 120,
          render: (_, record) => (
            <Button
              type="primary" size="small" icon={<EyeOutlined />}
              onClick={() => onViewDrawing(record)}
            >
              预览+标注
            </Button>
          ),
        },
      ]}
      dataSource={drawings}
      rowKey="id"
      size="small"
      pagination={false}
    />
  )
}

const MOCK_SETS: DrawingSet[] = [
  {
    id: 1,
    projectId: 1,
    name: '桥梁施工图第一版',
    uploadAt: '2026-03-01 09:00',
    processStatus: 'done',
    processProgress: 100,
    drawingCount: 1,
    pageCount: 3,
  },
]

const MOCK_PAGES: DrawingPage[] = Array.from({ length: 3 }, (_, i) => ({
  id: i + 1,
  drawingId: 1,
  pageNumber: i + 1,
  thumbnailUrl: '',
  extractStatus: 'done',
  confidence: 0.75 + Math.random() * 0.25,
}))

const MOCK_DRAWINGS: Drawing[] = [
  {
    id: 1,
    setId: 1,
    filename: '总体布置图.pdf',
    filePath: '',
    category: 'general',
    pageCount: 3,
    fileSize: 2048000,
    pdfType: 'vector',
    titleBlock: {
      drawingName: '桥梁总体布置图',
      drawingNumber: 'S-01',
      scale: '1:200',
      date: '2026-01',
      designUnit: 'XX设计院',
      specialty: '桥梁',
    },
  },
]
