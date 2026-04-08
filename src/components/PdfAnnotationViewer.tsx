import React, { useEffect, useState, useRef } from 'react'
import * as pdfjsLib from 'pdfjs-dist'
import type { Entity } from '../types'

// 配置PDF.js worker
pdfjsLib.GlobalWorkerOptions.workerSrc = new URL(
  'pdfjs-dist/build/pdf.worker.min.mjs',
  import.meta.url
).toString()

interface PdfAnnotationViewerProps {
  pdfUrl: string
  pageNumber: number
  entities?: Entity[]
  onPageChange?: (pageNumber: number) => void
  onEntityClick?: (entity: Entity) => void
  scale?: number
}

export const PdfAnnotationViewer: React.FC<PdfAnnotationViewerProps> = ({
  pdfUrl,
  pageNumber,
  entities = [],
  onPageChange,
  onEntityClick,
  scale = 1.5,
}) => {
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const overlayRef = useRef<HTMLDivElement>(null)
  const [pdfDocument, setPdfDocument] = useState<pdfjsLib.PDFDocumentProxy | null>(null)
  const [pdfPage, setPdfPage] = useState<pdfjsLib.PDFPageProxy | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  // 加载PDF文档
  useEffect(() => {
    console.log('PdfAnnotationViewer: 开始加载PDF', pdfUrl)
    setLoading(true)
    setError(null)

    const loadPdf = async () => {
      try {
        const urlWithTimestamp = pdfUrl.includes('?')
          ? `${pdfUrl}&t=${Date.now()}`
          : `${pdfUrl}?t=${Date.now()}`

        const loadingTask = pdfjsLib.getDocument(urlWithTimestamp)
        const pdf = await loadingTask.promise

        console.log('PDF加载成功, 页数:', pdf.numPages)
        setPdfDocument(pdf)
        setLoading(false)
      } catch (err) {
        console.error('PDF加载失败:', err)
        setError('PDF加载失败: ' + (err as Error).message)
        setLoading(false)
      }
    }

    loadPdf()

    return () => {
      setPdfDocument(null)
      setPdfPage(null)
    }
  }, [pdfUrl])

  // 加载和渲染页面
  useEffect(() => {
    const loadAndRenderPage = async () => {
      if (!pdfDocument || !canvasRef.current) return

      console.log('加载页面:', pageNumber)
      setLoading(true)

      try {
        const page = await pdfDocument.getPage(pageNumber)
        const viewport = page.getViewport({ scale })

        const canvas = canvasRef.current
        const context = canvas.getContext('2d')

        if (!context) {
          throw new Error('无法获取canvas上下文')
        }

        canvas.height = viewport.height
        canvas.width = viewport.width

        const renderContext = {
          canvasContext: context,
          viewport: viewport,
        }

        await page.render(renderContext).promise

        console.log('页面渲染完成')
        setPdfPage(page)
        setLoading(false)
      } catch (err) {
        console.error('页面渲染失败:', err)
        setError('页面渲染失败: ' + (err as Error).message)
        setLoading(false)
      }
    }

    loadAndRenderPage()
  }, [pdfDocument, pageNumber, scale])

  // 处理页面切换
  const handlePrevPage = () => {
    if (pdfDocument && pageNumber > 1 && onPageChange) {
      onPageChange(pageNumber - 1)
    }
  }

  const handleNextPage = () => {
    if (pdfDocument && pageNumber < pdfDocument.numPages && onPageChange) {
      onPageChange(pageNumber + 1)
    }
  }

  // 计算实体样式
  const getEntityStyle = (entity: Entity) => {
    if (!pdfPage) return { display: 'none' }

    const viewport = pdfPage.getViewport({ scale })
    const { bbox } = entity

    return {
      position: 'absolute',
      left: `${bbox.x}px`,
      top: `${bbox.y}px`,
      width: `${bbox.width}px`,
      height: `${bbox.height}px`,
      border: '2px solid',
      borderColor: getEntityColor(entity.type),
      backgroundColor: `${getEntityColor(entity.type)}22`,
      cursor: 'pointer',
      borderRadius: '2px',
      pointerEvents: 'auto',
    } as React.CSSProperties
  }

  // 根据实体类型获取颜色
  const getEntityColor = (type: string) => {
    const colors: Record<string, string> = {
      dimension: '#1890ff',
      text: '#52c41a',
      line: '#faad14',
      circle: '#722ed1',
      rectangle: '#eb2f96',
    }
    return colors[type] || '#000000'
  }

  if (error) {
    return (
      <div style={{ padding: '20px', textAlign: 'center', color: '#ff4d4f' }}>
        <p>{error}</p>
        <button onClick={() => window.location.reload()} style={{ marginTop: '10px' }}>
          重新加载
        </button>
      </div>
    )
  }

  return (
    <div style={{ width: '100%', height: '100%', display: 'flex', flexDirection: 'column' }}>
      {/* 工具栏 */}
      <div
        style={{
          padding: '12px',
          borderBottom: '1px solid #e8e8e8',
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center',
          backgroundColor: '#fafafa',
        }}
      >
        <span style={{ fontSize: '14px', fontWeight: 500 }}>
          {pdfDocument ? `第 ${pageNumber} / ${pdfDocument.numPages} 页` : '加载中...'}
        </span>
        <div style={{ display: 'flex', gap: '8px' }}>
          <span style={{ fontSize: '12px', color: '#666', marginRight: '16px' }}>
            实体数量: {entities.length}
          </span>
          <button
            onClick={handlePrevPage}
            disabled={!pdfDocument || pageNumber <= 1}
            style={{
              padding: '6px 12px',
              cursor: pdfDocument && pageNumber > 1 ? 'pointer' : 'not-allowed',
              opacity: pdfDocument && pageNumber > 1 ? 1 : 0.5,
            }}
          >
            上一页
          </button>
          <button
            onClick={handleNextPage}
            disabled={!pdfDocument || !pdfDocument.numPages || pageNumber >= pdfDocument.numPages}
            style={{
              padding: '6px 12px',
              cursor:
                pdfDocument && pdfDocument.numPages && pageNumber < pdfDocument.numPages
                  ? 'pointer'
                  : 'not-allowed',
              opacity:
                pdfDocument && pdfDocument.numPages && pageNumber < pdfDocument.numPages
                  ? 1
                  : 0.5,
            }}
          >
            下一页
          </button>
        </div>
      </div>

      {/* PDF渲染区域 */}
      <div
        style={{
          flex: 1,
          overflow: 'auto',
          display: 'flex',
          justifyContent: 'center',
          alignItems: 'flex-start',
          padding: '20px',
          backgroundColor: '#f0f0f0',
          position: 'relative',
        }}
      >
        {loading && !pdfDocument ? (
          <div style={{ textAlign: 'center', marginTop: '100px' }}>
            <p>加载中...</p>
          </div>
        ) : (
          <div style={{ position: 'relative' }}>
            <canvas
              ref={canvasRef}
              style={{
                boxShadow: '0 2px 8px rgba(0, 0, 0, 0.15)',
                maxWidth: '100%',
                display: 'block',
              }}
            />
            {/* 实体叠加层 */}
            {pdfPage && (
              <div
                ref={overlayRef}
                style={{
                  position: 'absolute',
                  top: 0,
                  left: 0,
                  width: '100%',
                  height: '100%',
                  pointerEvents: 'none',
                }}
              >
                {entities.map((entity) => (
                  <div
                    key={entity.id}
                    style={getEntityStyle(entity)}
                    onClick={() => onEntityClick?.(entity)}
                    title={`${entity.type}: ${JSON.stringify(entity.properties)}`}
                  />
                ))}
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  )
}
