/**
 * PdfViewer — 真实 PDF 渲染 + 文字块叠加层
 *
 * 坐标说明：
 *   后端返回的 bbox 是以 PDF pt（scale=1）为单位的屏幕坐标（左上角原点，y 向下）。
 *   前端 overlay 的坐标必须乘以「已渲染到 canvas 的实际 scale」才能和画面对齐。
 *
 * 关键设计：
 *   renderedScaleRef  — 记录「当前 canvas 已完成渲染时用的 scale」
 *   overlayScale      — state，渲染完成后才更新，触发 overlay re-render
 *   两者始终一致，保证 overlay 和 canvas 内容严格对齐。
 */
import React, { useEffect, useRef, useState, useCallback } from 'react'
import * as pdfjsLib from 'pdfjs-dist'
import type { TextBlock, BlockCategory } from '../types'

import workerUrl from 'pdfjs-dist/build/pdf.worker.min.js?url'
pdfjsLib.GlobalWorkerOptions.workerSrc = workerUrl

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
  blocks?: TextBlock[]
  highlightBlockId?: string | null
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

  const [pdfDoc, setPdfDoc]     = useState<pdfjsLib.PDFDocumentProxy | null>(null)
  const [userScale, setUserScale] = useState<number | null>(null)
  const [pageSize, setPageSize]   = useState({ w: 0, h: 0 })
  const [rendering, setRendering] = useState(false)
  const [loadError, setLoadError] = useState<string | null>(null)

  // ── 核心：overlayScale 是「已绘制到 canvas 的 scale」，overlay 只用这个值 ──
  const [overlayScale, setOverlayScale] = useState(1)
  const renderedScaleRef = useRef(1)   // 与 overlayScale 同步，供异步回调使用

  const renderTaskRef  = useRef<pdfjsLib.RenderTask | null>(null)
  const renderingRef   = useRef(false)  // 防止并发渲染
  // 记录「待执行的缩放值」：如果渲染中又来了新 scale，保存在这里，渲染完成后补一次
  const pendingScaleRef = useRef<number | null>(null)

  // 显示用的缩放百分比（还未提交渲染，但用户已看到按钮反馈）
  const displayScale = userScale ?? overlayScale

  // ── 加载 PDF ────────────────────────────────────────────
  useEffect(() => {
    if (!pdfUrl) return
    setLoadError(null)
    setPdfDoc(null)
    setPageSize({ w: 0, h: 0 })
    setOverlayScale(1)
    renderedScaleRef.current = 1
    setUserScale(null)
    renderingRef.current = false
    pendingScaleRef.current = null

    pdfjsLib.getDocument(pdfUrl).promise
      .then((doc) => setPdfDoc(doc))
      .catch((err) => setLoadError('PDF 加载失败: ' + err.message))
  }, [pdfUrl])

  // ── 渲染页面（核心） ─────────────────────────────────────
  const doRender = useCallback(async (
    doc: pdfjsLib.PDFDocumentProxy,
    page_number: number,
    targetScale: number | null,   // null = 自适应容器
  ) => {
    if (!canvasRef.current || !wrapRef.current) return

    // 取消上一次未完成的渲染
    if (renderTaskRef.current) {
      renderTaskRef.current.cancel()
      renderTaskRef.current = null
    }

    renderingRef.current = true
    setRendering(true)

    try {
      const page = await doc.getPage(page_number)
      const naturalViewport = page.getViewport({ scale: 1 })

      let scale: number
      if (targetScale !== null) {
        scale = targetScale
      } else {
        const containerWidth = (wrapRef.current?.clientWidth ?? 800) - 40
        scale = Math.min(containerWidth / naturalViewport.width, 3.0)
      }

      const viewport = page.getViewport({ scale })

      // 先设置 canvas 尺寸（同步），再开始渲染
      const canvas = canvasRef.current!
      canvas.width  = viewport.width
      canvas.height = viewport.height
      const ctx = canvas.getContext('2d')!

      // 同步更新 pageSize（容器大小），overlay 容器跟 canvas 一致
      setPageSize({ w: viewport.width, h: viewport.height })

      const task = page.render({ canvasContext: ctx, viewport })
      renderTaskRef.current = task
      await task.promise
      renderTaskRef.current = null

      // ✅ 渲染完成：更新 overlayScale，overlay 此刻才重绘，与 canvas 严格对齐
      renderedScaleRef.current = scale
      setOverlayScale(scale)
      setRendering(false)
      renderingRef.current = false

      // 如果渲染期间有新的 scale 请求，补渲染一次
      if (pendingScaleRef.current !== null) {
        const nextScale = pendingScaleRef.current
        pendingScaleRef.current = null
        doRender(doc, page_number, nextScale)
      }
    } catch (err: any) {
      if (err?.name !== 'RenderingCancelledException') {
        setLoadError('页面渲染失败: ' + err.message)
        setRendering(false)
        renderingRef.current = false
      } else {
        // 被取消时也解锁（新的渲染请求会接管）
        renderingRef.current = false
      }
    }
  }, [])

  // userScale 或 pageNumber 变化 → 触发重新渲染
  useEffect(() => {
    if (!pdfDoc) return

    if (renderingRef.current) {
      // 正在渲染中：记录下待执行的 scale，渲染完成后自动补渲
      pendingScaleRef.current = userScale  // null 表示自适应
      return
    }

    doRender(pdfDoc, pageNumber, userScale)
  }, [pdfDoc, pageNumber, userScale, doRender])

  // ── 高亮块变化时滚动 + 自动放大 ──────────────────────────
  useEffect(() => {
    if (!highlightBlockId) return
    if (focusRef.current && !rendering) {
      focusRef.current.scrollIntoView({ behavior: 'smooth', block: 'center' })
    }
    // 自动放大到 1.5 倍（仅在自适应模式下触发一次）
    if (userScale === null) {
      const timer = setTimeout(() => setUserScale(1.5), 300)
      return () => clearTimeout(timer)
    }
  }, [highlightBlockId, rendering, userScale])

  // ── 渲染叠加层（只在 overlayScale 更新后触发）────────────
  const renderOverlay = useCallback(() => {
    if (pageSize.w === 0) return null
    const scale = overlayScale   // ← 始终等于 canvas 已渲染时的 scale

    return blocks.map((b) => {
      const isHighlight = b.id === highlightBlockId
      const color = CATEGORY_COLOR[b.category] ?? '#666'
      const style: React.CSSProperties = {
        position: 'absolute',
        left:   Math.round(b.bbox.x      * scale),
        top:    Math.round(b.bbox.y      * scale),
        width:  Math.round(b.bbox.width  * scale),
        height: Math.round(b.bbox.height * scale),
        border: `1.5px solid ${color}`,
        backgroundColor: isHighlight ? `${color}55` : `${color}18`,
        cursor: 'pointer',
        borderRadius: 2,
        boxSizing: 'border-box',
        boxShadow: isHighlight ? `0 0 0 3px ${color}88` : 'none',
        transition: 'background-color 0.2s',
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
  }, [blocks, overlayScale, highlightBlockId, pageSize, onBlockClick])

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
          缩放: {Math.round(displayScale * 100)}%
        </span>
        <button
          onClick={() => {
            const base = userScale ?? overlayScale
            setUserScale(Math.max(0.3, base * 0.85))
          }}
          style={{ padding: '4px 8px', fontSize: 14 }}
        >−</button>
        <button
          onClick={() => {
            const base = userScale ?? overlayScale
            setUserScale(Math.min(6.0, base * 1.15))
          }}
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
            {/* 文字块叠加层：只在 overlayScale 与 canvas 渲染 scale 一致时显示 */}
            <div style={{
              position: 'absolute', top: 0, left: 0,
              width: pageSize.w, height: pageSize.h,
              pointerEvents: 'none',
              // 渲染中隐藏 overlay，避免 canvas 还没更新时 overlay 已经按新 scale 错位
              opacity: rendering ? 0 : 1,
              transition: 'opacity 0.15s',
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
