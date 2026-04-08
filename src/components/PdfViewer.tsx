/**
 * PdfViewer — 真实 PDF 渲染 + 文字块叠加层
 *
 * 坐标说明：
 *   后端返回的 bbox 已是"屏幕坐标系（左上角原点）"的 pt 值。
 *   前端按 renderScale 缩放后与 canvas 上的内容对齐。
 *
 * 功能：
 *   - 渲染 PDF 页面
 *   - 将文字块以半透明高亮叠加在 canvas 上方
 *   - highlightBlockId：高亮指定块（从实体列表点击触发）
 *   - onBlockClick：点击高亮块的回调
 */
import React, { useEffect, useRef, useState, useCallback } from 'react'
import * as pdfjsLib from 'pdfjs-dist'
import type { TextBlock, BlockCategory } from '../types'

// pdfjs-dist 3.x 用 .js，4.x 才有 .mjs
// 用 Vite 的 ?url 导入确保路径正确
import workerUrl from 'pdfjs-dist/build/pdf.worker.min.js?url'
pdfjsLib.GlobalWorkerOptions.workerSrc = workerUrl

// 各类别颜色（背景透明 + 边框）
const CATEGORY_COLOR: Record<BlockCategory | string, string> = {
  title:      '#fa541c',
  drawing_no: '#1677ff',
  dimension:  '#52c41a',
  annotation: '#722ed1',
  text:       '#faad14',
}

interface PdfViewerProps {
  pdfUrl: string
  pageNumber: number
  totalPages: number
  blocks?: TextBlock[]           // 当前页文字块
  highlightBlockId?: string | null  // 要聚焦高亮的块 id
  onPageChange: (p: number) => void
  onBlockClick?: (block: TextBlock) => void
}

export const PdfViewer: React.FC<PdfViewerProps> = ({
  pdfUrl,
  pageNumber,
  totalPages,
  blocks = [],
  highlightBlockId,
  onPageChange,
  onBlockClick,
}) => {
  const canvasRef  = useRef<HTMLCanvasElement>(null)
  const wrapRef    = useRef<HTMLDivElement>(null)
  const focusRef   = useRef<HTMLDivElement>(null)

  const [pdfDoc, setPdfDoc]       = useState<pdfjsLib.PDFDocumentProxy | null>(null)
  const [renderScale, setRenderScale] = useState(1)
  const [userScale, setUserScale] = useState<number | null>(null)  // 用户手动缩放
  const [pageSize, setPageSize]   = useState({ w: 0, h: 0 })
  const [rendering, setRendering] = useState(false)
  const [loadError, setLoadError] = useState<string | null>(null)
  const renderTaskRef = useRef<pdfjsLib.RenderTask | null>(null)
  const isRenderingRef = useRef(false)  // 渲染锁，防止重复渲染

  // 计算实际缩放：用户手动缩放优先，否则自动适应容器
  const actualScale = userScale !== null ? userScale : renderScale

  // ── 加载 PDF 文档 ──────────────────────────────────────
  useEffect(() => {
    if (!pdfUrl) return
    setLoadError(null)
    setPdfDoc(null)
    setRenderScale(1)
    setUserScale(null)  // 重置手动缩放
    isRenderingRef.current = false  // 重置渲染锁

    pdfjsLib.getDocument(pdfUrl).promise
      .then((doc) => {
        setPdfDoc(doc)
      })
      .catch((err) => {
        setLoadError('PDF 加载失败: ' + err.message)
      })
  }, [pdfUrl])

  // ── 渲染当前页（统一处理所有渲染场景） ─────────────────────────────────
  useEffect(() => {
    if (!pdfDoc || !canvasRef.current || !wrapRef.current) return

    // 防止重复渲染
    if (isRenderingRef.current) {
      console.log('[PDFViewer] 跳过重复渲染请求')
      return
    }

    // 取消上一次未完成的渲染
    if (renderTaskRef.current) {
      renderTaskRef.current.cancel()
      renderTaskRef.current = null
    }

    isRenderingRef.current = true
    setRendering(true)

    const container = wrapRef.current
    const containerWidth = container.clientWidth - 40  // padding

    ;(async () => {
      try {
        const page = await pdfDoc.getPage(pageNumber)
        const naturalViewport = page.getViewport({ scale: 1 })

        // 计算缩放：用户手动缩放优先，否则自动适应容器
        let scale: number
        if (userScale !== null) {
          scale = userScale
        } else {
          scale = Math.min(containerWidth / naturalViewport.width, 3.0)
        }

        const viewport = page.getViewport({ scale })

        setRenderScale(scale)
        setPageSize({ w: viewport.width, h: viewport.height })

        const canvas = canvasRef.current!
        canvas.width  = viewport.width
        canvas.height = viewport.height
        const ctx = canvas.getContext('2d')!

        const task = page.render({ canvasContext: ctx, viewport })
        renderTaskRef.current = task
        await task.promise
        // 渲染完成后清除任务引用
        renderTaskRef.current = null
        setRendering(false)
        isRenderingRef.current = false
      } catch (err: any) {
        if (err?.name !== 'RenderingCancelledException') {
          setLoadError('页面渲染失败: ' + err.message)
          setRendering(false)
          isRenderingRef.current = false
        }
      }
    })()
  }, [pdfDoc, pageNumber, userScale])  // 依赖项包括 userScale

  // ── 高亮块变化时滚动到可视区并自动放大 ─────────────────
  useEffect(() => {
    if (highlightBlockId && focusRef.current && !rendering) {
      focusRef.current.scrollIntoView({ behavior: 'smooth', block: 'center' })
      // 自动放大到 1.5 倍（如果之前是自动缩放）
      // 延迟执行以避免与渲染冲突
      if (userScale === null) {
        const timer = setTimeout(() => {
          setUserScale(1.5)
        }, 300)  // 增加延迟到 300ms，确保渲染完成
        return () => clearTimeout(timer)
      }
    }
  }, [highlightBlockId, rendering, userScale])

  // ── 渲染块叠加层 ────────────────────────────────────────
  const renderOverlay = useCallback(() => {
    if (pageSize.w === 0) return null
    return blocks.map((b) => {
      const isHighlight = b.id === highlightBlockId
      const color = CATEGORY_COLOR[b.category] ?? '#666'
      const style: React.CSSProperties = {
        position: 'absolute',
        left:   b.bbox.x * actualScale,
        top:    b.bbox.y * actualScale,
        width:  b.bbox.width  * actualScale,
        height: b.bbox.height * actualScale,
        border: `1.5px solid ${color}`,
        backgroundColor: isHighlight ? `${color}55` : `${color}18`,
        cursor: 'pointer',
        borderRadius: 2,
        boxSizing: 'border-box',
        transition: isHighlight ? 'none' : 'background-color 0.2s', // 高亮时不延迟
        // 高亮时加发光
        boxShadow: isHighlight ? `0 0 0 3px ${color}88` : 'none',
      }
      return (
        <div
          key={b.id}
          ref={isHighlight ? focusRef : undefined}
          style={style}
          title={`[${b.category}] ${b.text}${b.confidence !== undefined ? ` (${(b.confidence * 100).toFixed(0)}%)` : ''}`}
          onClick={() => onBlockClick?.(b)}
        />
      )
    })
  }, [blocks, actualScale, highlightBlockId, pageSize, onBlockClick])

  if (loadError) {
    return (
      <div style={{ padding: 40, textAlign: 'center', color: '#f5222d' }}>
        {loadError}
      </div>
    )
  }

  return (
    <div style={{ display: 'flex', flexDirection: 'column', height: '100%' }}>
      {/* 工具栏 */}
      <div style={{
        padding: '8px 16px',
        borderBottom: '1px solid #e8e8e8',
        background: '#fafafa',
        display: 'flex',
        alignItems: 'center',
        gap: 12,
        flexShrink: 0,
      }}>
        <button
          disabled={pageNumber <= 1}
          onClick={() => onPageChange(pageNumber - 1)}
          style={{ padding: '4px 12px' }}
        >◀ 上一页</button>
        <span style={{ fontSize: 13 }}>
          {rendering ? '渲染中…' : `第 ${pageNumber} / ${totalPages} 页`}
        </span>
        <button
          disabled={pageNumber >= totalPages}
          onClick={() => onPageChange(pageNumber + 1)}
          style={{ padding: '4px 12px' }}
        >下一页 ▶</button>

        {/* 缩放控制 */}
        <span style={{ fontSize: 12, color: '#999', marginLeft: 16 }}>
          缩放: {Math.round(actualScale * 100)}%
        </span>
        <button
          onClick={() => setUserScale(userScale === null ? 1.5 : Math.max(0.5, userScale! * 0.9))}
          style={{ padding: '4px 8px', fontSize: 14 }}
        >-</button>
        <button
          onClick={() => setUserScale(userScale === null ? 1.5 : Math.min(5.0, userScale! * 1.1))}
          style={{ padding: '4px 8px', fontSize: 14 }}
        >+</button>
        <button
          onClick={() => setUserScale(null)}
          style={{ padding: '4px 12px', fontSize: 12 }}
        >自适应</button>

        <span style={{ fontSize: 12, color: '#999', marginLeft: 'auto' }}>
          识别到 {blocks.length} 个文字块
        </span>
      </div>

      {/* 渲染区域 */}
      <div ref={wrapRef} style={{
        flex: 1,
        overflow: 'auto',
        background: '#888',
        display: 'flex',
        justifyContent: 'center',
        alignItems: 'flex-start',
        padding: 20,
      }}>
        {!pdfDoc ? (
          <div style={{ color: '#fff', marginTop: 80 }}>加载中…</div>
        ) : (
          <div style={{
            position: 'relative',
            width: pageSize.w,
            height: pageSize.h,
            flexShrink: 0,
          }}>
            <canvas ref={canvasRef} style={{ display: 'block' }} />
            {/* 文字块叠加层 */}
            <div style={{
              position: 'absolute', top: 0, left: 0,
              width: pageSize.w, height: pageSize.h,
              pointerEvents: 'none',
            }}>
              <div style={{ position: 'relative', width: '100%', height: '100%',
                            pointerEvents: 'auto' }}>
                {renderOverlay()}
              </div>
            </div>
          </div>
        )}
      </div>

      {/* 图例 */}
      <div style={{
        padding: '6px 16px',
        borderTop: '1px solid #e8e8e8',
        background: '#fafafa',
        display: 'flex',
        gap: 16,
        fontSize: 12,
        flexShrink: 0,
      }}>
        {Object.entries(CATEGORY_COLOR).map(([cat, color]) => (
          <span key={cat} style={{ display: 'flex', alignItems: 'center', gap: 4 }}>
            <span style={{
              display: 'inline-block', width: 12, height: 12,
              background: color, borderRadius: 2, opacity: 0.8,
            }} />
            {cat}
          </span>
        ))}
      </div>
    </div>
  )
}
