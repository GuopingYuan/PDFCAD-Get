/**
 * PdfAnnotationViewer - PDF 标注查看器
 *
 * 功能：
 * 1. 渲染 PDF 页面（基于 pdf.js）
 * 2. 在 PDF 侧边展示每页提取的数据列表
 * 3. 点击数据项 → 跳转对应页 → 在 PDF 上高亮标注该位置
 * 4. 支持缩放、翻页、标注闪烁动画
 */
import React, { useState, useEffect, useRef, useCallback } from 'react'
import {
  Button, Spin, Space, Typography, Slider, Tag,
  Progress, Tooltip, Empty, Badge, Divider, message,
} from 'antd'
import {
  ZoomInOutlined, ZoomOutOutlined, FullscreenOutlined,
  LeftOutlined, RightOutlined, RotateRightOutlined,
  AimOutlined, FileTextOutlined,
} from '@ant-design/icons'
import * as pdfjsLib from 'pdfjs-dist'
import type { DrawingEntity, PdfAnnotation } from '../../types'
import { drawingApi } from '../../api'

// 配置 PDF.js worker
pdfjsLib.GlobalWorkerOptions.workerSrc = new URL(
  'pdfjs-dist/build/pdf.worker.min.mjs',
  import.meta.url,
).toString()

const { Text } = Typography

// 实体类型中文映射
const ENTITY_TYPE_MAP: Record<string, string> = {
  pier_height: '墩高',
  pile_diameter: '桩径',
  pile_length: '桩长',
  pile_count: '桩根数',
  concrete_grade: '混凝土等级',
  rebar_grade: '钢筋等级',
  bearing_capacity: '承载力',
  elevation: '标高',
  span_length: '跨径',
  beam_height: '梁高',
  cap_size: '承台尺寸',
  pier_diameter: '墩柱直径',
  quantity: '工程量',
}

// 不同类型使用不同颜色
const ENTITY_COLORS: Record<string, string> = {
  pier_height: '#ff4d4f',
  pile_diameter: '#1677ff',
  pile_length: '#52c41a',
  pile_count: '#faad14',
  concrete_grade: '#722ed1',
  rebar_grade: '#eb2f96',
  bearing_capacity: '#13c2c2',
  elevation: '#fa8c16',
  default: '#1677ff',
}

function getEntityColor(type: string): string {
  return ENTITY_COLORS[type] || ENTITY_COLORS.default
}

interface PdfAnnotationViewerProps {
  /** 图纸ID（用于获取PDF和实体） */
  drawingId: number
  /** 图纸名称 */
  drawingName?: string
  /** 初始页码 */
  initialPage?: number
  /** 初始高亮实体ID */
  initialEntityId?: number
  /** 初始标注（从外部传入，可选） */
  initialAnnotations?: PdfAnnotation[]
  /** 高度 */
  height?: number | string
  /** 是否显示侧边栏（提取数据列表） */
  showSidebar?: boolean
}

const PdfAnnotationViewer: React.FC<PdfAnnotationViewerProps> = ({
  drawingId,
  drawingName: _drawingName = '图纸预览',
  initialPage = 1,
  initialEntityId,
  initialAnnotations = [],
  height = '100%',
  showSidebar = true,
}) => {
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const containerRef = useRef<HTMLDivElement>(null)
  const overlayCanvasRef = useRef<HTMLCanvasElement>(null)

  const [pdfDoc, setPdfDoc] = useState<pdfjsLib.PDFDocumentProxy | null>(null)
  const [currentPage, setCurrentPage] = useState(initialPage)
  const [totalPages, setTotalPages] = useState(0)
  const [scale, setScale] = useState(1.2)
  const [rotation, setRotation] = useState(0)
  const [loading, setLoading] = useState(false)
  const [pdfLoading, setPdfLoading] = useState(false)

  const [entities, setEntities] = useState<DrawingEntity[]>([])
  const [entitiesLoading, setEntitiesLoading] = useState(false)
  const [activeEntityId, setActiveEntityId] = useState<number | null>(null)
  const [annotations, setAnnotations] = useState<PdfAnnotation[]>(initialAnnotations)

  const renderTaskRef = useRef<pdfjsLib.RenderTask | null>(null)

  // ==================== 加载 PDF ====================
  useEffect(() => {
    if (!drawingId) return
    const pdfUrl = drawingApi.getPdfUrl(drawingId)
    setPdfLoading(true)
    pdfjsLib.getDocument(pdfUrl).promise
      .then(doc => {
        setPdfDoc(doc)
        setTotalPages(doc.numPages)
        setCurrentPage(initialPage)
      })
      .catch(err => {
        console.error('PDF加载失败:', err)
        message.error('PDF加载失败，请检查文件是否存在')
      })
      .finally(() => setPdfLoading(false))

    return () => { renderTaskRef.current?.cancel() }
  }, [drawingId])

  // ==================== 加载实体数据 ====================
  useEffect(() => {
    if (!drawingId) return
    setEntitiesLoading(true)
    drawingApi.getEntities(drawingId)
      .then(res => {
        const list = (res as any)
        setEntities(Array.isArray(list) ? list : [])
      })
      .catch(() => setEntities([]))
      .finally(() => setEntitiesLoading(false))
  }, [drawingId])

  // 如果有初始实体ID，自动高亮
  useEffect(() => {
    if (initialEntityId && entities.length > 0) {
      const entity = entities.find(e => e.id === initialEntityId)
      if (entity) {
        handleEntityClick(entity)
      }
    }
  }, [initialEntityId, entities])

  // ==================== 渲染 PDF 页面 ====================
  const renderPage = useCallback(async () => {
    if (!pdfDoc || !canvasRef.current) return
    if (renderTaskRef.current) {
      renderTaskRef.current.cancel()
    }
    setLoading(true)
    try {
      const page = await pdfDoc.getPage(currentPage)
      const viewport = page.getViewport({ scale, rotation })
      const canvas = canvasRef.current
      const ctx = canvas.getContext('2d')!
      canvas.width = viewport.width
      canvas.height = viewport.height

      // 同步 overlay canvas 尺寸
      if (overlayCanvasRef.current) {
        overlayCanvasRef.current.width = viewport.width
        overlayCanvasRef.current.height = viewport.height
      }

      const renderTask = page.render({ canvasContext: ctx, viewport })
      renderTaskRef.current = renderTask
      await renderTask.promise

      // 渲染标注层
      renderAnnotations(viewport)
    } catch (err: any) {
      if (err?.name !== 'RenderingCancelledException') {
        console.error('页面渲染错误:', err)
      }
    } finally {
      setLoading(false)
    }
  }, [pdfDoc, currentPage, scale, rotation, annotations, activeEntityId])

  useEffect(() => { renderPage() }, [renderPage])

  // ==================== 渲染标注层 ====================
  const renderAnnotations = useCallback((viewport: pdfjsLib.PageViewport) => {
    const overlayCanvas = overlayCanvasRef.current
    if (!overlayCanvas) return
    const ctx = overlayCanvas.getContext('2d')!
    ctx.clearRect(0, 0, overlayCanvas.width, overlayCanvas.height)

    const pageAnnotations = annotations.filter(a => a.pageNum === currentPage)
    pageAnnotations.forEach(ann => {
      const isActive = ann.id === `entity-${activeEntityId}`
      // PDF坐标系到canvas坐标系转换
      const [x1, y1, x2, y2] = viewport.convertToViewportRectangle([
        ann.x, ann.y, ann.x + ann.width, ann.y + ann.height,
      ])
      const x = Math.min(x1, x2)
      const y = Math.min(y1, y2)
      const w = Math.abs(x2 - x1)
      const h = Math.abs(y2 - y1)

      const color = ann.color || '#1677ff'

      ctx.save()
      ctx.strokeStyle = color
      ctx.lineWidth = isActive ? 3 : 2
      ctx.setLineDash(isActive ? [] : [4, 2])
      ctx.strokeRect(x - 2, y - 2, w + 4, h + 4)

      // 半透明填充
      const alpha = isActive ? 0.25 : 0.12
      ctx.fillStyle = color.startsWith('#')
        ? hexToRgba(color, alpha)
        : color.replace('rgb', 'rgba').replace(')', `, ${alpha})`)
      ctx.fillRect(x - 2, y - 2, w + 4, h + 4)

      // 标签背景
      if (ann.label) {
        ctx.setLineDash([])
        const labelText = ann.label
        ctx.font = `${isActive ? 'bold ' : ''}11px Arial`
        const textWidth = ctx.measureText(labelText).width
        ctx.fillStyle = color
        ctx.fillRect(x - 2, y - 18, textWidth + 8, 16)
        ctx.fillStyle = '#fff'
        ctx.fillText(labelText, x + 2, y - 5)
      }
      ctx.restore()
    })
  }, [annotations, currentPage, activeEntityId])

  function hexToRgba(hex: string, alpha: number): string {
    const r = parseInt(hex.slice(1, 3), 16)
    const g = parseInt(hex.slice(3, 5), 16)
    const b = parseInt(hex.slice(5, 7), 16)
    return `rgba(${r},${g},${b},${alpha})`
  }

  // ==================== 点击实体跳转高亮 ====================
  const handleEntityClick = useCallback((entity: DrawingEntity) => {
    const { source_page, bbox, entity_name, entity_type } = entity

    // 1. 切换到对应页
    setCurrentPage(source_page)
    setActiveEntityId(entity.id)

    // 2. 生成标注
    if (bbox) {
      const color = getEntityColor(entity_type)
      const ann: PdfAnnotation = {
        id: `entity-${entity.id}`,
        pageNum: source_page,
        x: bbox.x,
        y: bbox.y,
        width: bbox.w,
        height: bbox.h,
        color,
        label: `${ENTITY_TYPE_MAP[entity_type] || entity_type}: ${entity.value}${entity.unit}`,
        metadata: {
          field: entity_name,
          value: entity.value,
          unit: entity.unit,
          confidence: entity.confidence,
          entityType: entity_type,
        }
      }
      setAnnotations(prev => {
        const filtered = prev.filter(a => a.id !== ann.id)
        return [...filtered, ann]
      })
    }

    // 3. 滚动到顶部方便看到标注
    setTimeout(() => {
      containerRef.current?.scrollTo({ top: 0, behavior: 'smooth' })
    }, 100)
  }, [])

  // 从数据源（DataSource）跳转
  const handleDataSourceClick = useCallback((
    _sourceDrawingId: number | undefined,
    sourcePage: number,
    bbox: { x: number; y: number; w: number; h: number } | undefined,
    field: string,
    value: string | number,
    unit: string,
    confidence: number
  ) => {
    if (!bbox) {
      message.warning('该数据暂无位置信息')
      return
    }
    // 切换页
    setCurrentPage(sourcePage)
    const annId = `datasource-${field}-${sourcePage}`
    const ann: PdfAnnotation = {
      id: annId,
      pageNum: sourcePage,
      x: bbox.x,
      y: bbox.y,
      width: bbox.w,
      height: bbox.h,
      color: '#52c41a',
      label: `${field}: ${value}${unit}`,
      metadata: { field, value, unit, confidence },
    }
    setAnnotations(prev => {
      const filtered = prev.filter(a => a.id !== annId)
      return [...filtered, ann]
    })
    setActiveEntityId(null)

    setTimeout(() => {
      containerRef.current?.scrollTo({ top: 0, behavior: 'smooth' })
    }, 100)
  }, [])

  // 暴露给外部的方法
  ;(PdfAnnotationViewer as any)._handleDataSourceClick = handleDataSourceClick

  // ==================== 当前页实体列表 ====================
  const currentPageEntities = entities.filter(e => e.source_page === currentPage)
  const allPages = Array.from(new Set(entities.map(e => e.source_page))).sort((a, b) => a - b)

  // ==================== 控制函数 ====================
  const prevPage = () => setCurrentPage(p => Math.max(1, p - 1))
  const nextPage = () => setCurrentPage(p => Math.min(totalPages, p + 1))
  const zoomIn = () => setScale(s => Math.min(3, +(s + 0.2).toFixed(1)))
  const zoomOut = () => setScale(s => Math.max(0.3, +(s - 0.2).toFixed(1)))
  const fitWidth = () => {
    if (containerRef.current) {
      const w = containerRef.current.clientWidth - 32
      setScale(w / 595)
    }
  }
  const clearAnnotations = () => {
    setAnnotations([])
    setActiveEntityId(null)
  }

  // ==================== 渲染 ====================
  const sidebarWidth = showSidebar ? 280 : 0

  return (
    <div style={{ display: 'flex', height, overflow: 'hidden', background: '#f0f2f5' }}>
      {/* ===== PDF 预览区 ===== */}
      <div style={{ flex: 1, display: 'flex', flexDirection: 'column', minWidth: 0 }}>
        {/* 工具栏 */}
        <div style={{
          display: 'flex', alignItems: 'center', gap: 6, padding: '6px 12px',
          background: '#fff', borderBottom: '1px solid #e8e8e8', flexShrink: 0,
          flexWrap: 'wrap',
        }}>
          <Button icon={<LeftOutlined />} size="small" onClick={prevPage} disabled={currentPage <= 1} />
          <Text style={{ fontSize: 13, minWidth: 70, textAlign: 'center' }}>
            {currentPage} / {totalPages || '-'}
          </Text>
          <Button icon={<RightOutlined />} size="small" onClick={nextPage} disabled={currentPage >= totalPages} />
          <div style={{ width: 1, height: 18, background: '#e8e8e8', margin: '0 2px' }} />
          <Button icon={<ZoomOutOutlined />} size="small" onClick={zoomOut} />
          <Slider
            value={Math.round(scale * 100)}
            min={30} max={300}
            style={{ width: 90 }}
            tooltip={{ formatter: v => `${v}%` }}
            onChange={v => setScale(v / 100)}
          />
          <Button icon={<ZoomInOutlined />} size="small" onClick={zoomIn} />
          <Text style={{ fontSize: 12, color: '#888', minWidth: 38 }}>{Math.round(scale * 100)}%</Text>
          <div style={{ width: 1, height: 18, background: '#e8e8e8', margin: '0 2px' }} />
          <Button icon={<RotateRightOutlined />} size="small" onClick={() => setRotation(r => (r + 90) % 360)} />
          <Button icon={<FullscreenOutlined />} size="small" onClick={fitWidth}>适合宽度</Button>
          {annotations.length > 0 && (
            <Button
              size="small"
              onClick={clearAnnotations}
              style={{ color: '#888' }}
            >
              清除标注 ({annotations.length})
            </Button>
          )}
        </div>

        {/* Canvas 区域 */}
        <div
          ref={containerRef}
          style={{
            flex: 1, overflow: 'auto', background: '#525659',
            display: 'flex', justifyContent: 'center', padding: 16,
            position: 'relative',
          }}
        >
          {(loading || pdfLoading) && (
            <div style={{
              position: 'absolute', inset: 0, display: 'flex',
              alignItems: 'center', justifyContent: 'center',
              background: 'rgba(0,0,0,0.3)', zIndex: 10,
            }}>
              <Spin size="large" tip="加载中..." />
            </div>
          )}
          {!pdfDoc && !pdfLoading ? (
            <div style={{
              color: '#ccc', fontSize: 14, display: 'flex',
              alignItems: 'center', justifyContent: 'center', width: '100%',
            }}>
              <Empty description="暂无PDF文件" image={Empty.PRESENTED_IMAGE_SIMPLE} />
            </div>
          ) : (
            <div style={{ position: 'relative', display: 'inline-block' }}>
              {/* PDF 渲染层 */}
              <canvas
                ref={canvasRef}
                style={{ display: 'block', boxShadow: '0 4px 20px rgba(0,0,0,0.4)' }}
              />
              {/* 标注覆盖层 */}
              <canvas
                ref={overlayCanvasRef}
                style={{
                  position: 'absolute', top: 0, left: 0,
                  pointerEvents: 'none',
                }}
              />
            </div>
          )}
        </div>
      </div>

      {/* ===== 侧边栏：提取数据列表 ===== */}
      {showSidebar && (
        <div style={{
          width: sidebarWidth, flexShrink: 0,
          display: 'flex', flexDirection: 'column',
          background: '#fff', borderLeft: '1px solid #e8e8e8',
          overflow: 'hidden',
        }}>
          {/* 侧边栏头部 */}
          <div style={{
            padding: '10px 12px', borderBottom: '1px solid #f0f0f0',
            background: '#fafafa',
          }}>
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
              <Space>
                <FileTextOutlined style={{ color: '#1677ff' }} />
                <Text strong style={{ fontSize: 13 }}>识别数据</Text>
                <Badge count={entities.length} size="small" />
              </Space>
            </div>
            <Text type="secondary" style={{ fontSize: 11, display: 'block', marginTop: 2 }}>
              点击数据可跳转PDF对应位置
            </Text>
          </div>

          {/* 页面快速导航 */}
          {allPages.length > 0 && (
            <div style={{ padding: '6px 12px', borderBottom: '1px solid #f0f0f0' }}>
              <Text type="secondary" style={{ fontSize: 11 }}>跳转页面：</Text>
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: 4, marginTop: 4 }}>
                {allPages.map(p => (
                  <Tag
                    key={p}
                    style={{ cursor: 'pointer', fontSize: 11 }}
                    color={p === currentPage ? 'blue' : 'default'}
                    onClick={() => setCurrentPage(p)}
                  >
                    第{p}页
                  </Tag>
                ))}
              </div>
            </div>
          )}

          {/* 数据列表 */}
          <div style={{ flex: 1, overflow: 'auto', padding: '0 0 8px' }}>
            {entitiesLoading ? (
              <div style={{ textAlign: 'center', padding: 20 }}><Spin /></div>
            ) : entities.length === 0 ? (
              <div style={{ padding: 16 }}>
                <Empty description="暂无提取数据" image={Empty.PRESENTED_IMAGE_SIMPLE} />
              </div>
            ) : (
              <>
                {/* 当前页数据 */}
                {currentPageEntities.length > 0 && (
                  <>
                    <div style={{ padding: '8px 12px 4px', background: '#f6f6f6' }}>
                      <Text type="secondary" style={{ fontSize: 11 }}>
                        📄 第 {currentPage} 页（{currentPageEntities.length} 项）
                      </Text>
                    </div>
                    {currentPageEntities.map(entity => (
                      <EntityCard
                        key={entity.id}
                        entity={entity}
                        isActive={activeEntityId === entity.id}
                        onClick={() => handleEntityClick(entity)}
                      />
                    ))}
                    <Divider style={{ margin: '4px 0' }} />
                  </>
                )}

                {/* 其他页数据 */}
                {entities.filter(e => e.source_page !== currentPage).length > 0 && (
                  <>
                    <div style={{ padding: '8px 12px 4px', background: '#f6f6f6' }}>
                      <Text type="secondary" style={{ fontSize: 11 }}>
                        📋 其他页面（点击可跳转）
                      </Text>
                    </div>
                    {entities
                      .filter(e => e.source_page !== currentPage)
                      .map(entity => (
                        <EntityCard
                          key={entity.id}
                          entity={entity}
                          isActive={activeEntityId === entity.id}
                          onClick={() => handleEntityClick(entity)}
                        />
                      ))}
                  </>
                )}
              </>
            )}
          </div>
        </div>
      )}
    </div>
  )
}

// ===== 实体卡片组件 =====
interface EntityCardProps {
  entity: DrawingEntity
  isActive: boolean
  onClick: () => void
}

const EntityCard: React.FC<EntityCardProps> = ({ entity, isActive, onClick }) => {
  const color = getEntityColor(entity.entity_type)
  const typeName = ENTITY_TYPE_MAP[entity.entity_type] || entity.entity_type
  const confPercent = Math.round((entity.confidence || 0) * 100)

  return (
    <div
      onClick={onClick}
      style={{
        padding: '8px 12px',
        cursor: 'pointer',
        borderLeft: isActive ? `3px solid ${color}` : '3px solid transparent',
        background: isActive ? `${color}10` : 'transparent',
        transition: 'all 0.15s',
        borderBottom: '1px solid #f5f5f5',
      }}
    >
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 2 }}>
        <Space size={4}>
          <AimOutlined style={{ color, fontSize: 11 }} />
          <Tag
            color={color}
            style={{ fontSize: 10, padding: '0 4px', margin: 0, lineHeight: '16px' }}
          >
            {typeName}
          </Tag>
          <Text style={{ fontSize: 11, color: '#666' }}>第{entity.source_page}页</Text>
        </Space>
        <Tooltip title={`置信度 ${confPercent}%`}>
          <Progress
            percent={confPercent}
            size="small"
            style={{ width: 50, margin: 0 }}
            showInfo={false}
            status={confPercent >= 90 ? 'success' : confPercent >= 70 ? 'normal' : 'exception'}
          />
        </Tooltip>
      </div>
      <div style={{ display: 'flex', alignItems: 'baseline', gap: 4 }}>
        <Text style={{ fontSize: 13, fontWeight: 500, color: '#333' }}>
          {entity.entity_name}
        </Text>
        <Text style={{ fontSize: 14, color, fontWeight: 600 }}>
          {entity.value}
        </Text>
        <Text type="secondary" style={{ fontSize: 11 }}>{entity.unit}</Text>
      </div>
      <Text type="secondary" style={{ fontSize: 10, display: 'block', marginTop: 1 }}>
        {entity.raw_text?.slice(0, 40)}{(entity.raw_text?.length || 0) > 40 ? '…' : ''}
      </Text>
    </div>
  )
}

export default PdfAnnotationViewer
export { getEntityColor, ENTITY_TYPE_MAP }
