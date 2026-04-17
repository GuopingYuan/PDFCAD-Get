/**
 * SmartReview — 主工作页面
 *
 * 布局：左侧图纸列表 + 中间 PDF 查看器 + 右侧实体面板
 *
 * 数据流：
 *   1. 用户上传 PDF → 后端提取文字块、图纸属性 → 存入 DB
 *   2. 选中图纸 → PdfViewer 加载 PDF → 同时请求当前页文字块
 *   3. 翻页 → 重新请求该页文字块 → 更新叠加层
 *   4. 右侧实体面板点击某条 → onLocate → PdfViewer 高亮 + 滚动定位
 */
import React, { useEffect, useState, useCallback } from 'react'
import { useDrawingStore } from '../stores/drawingStore'
import { PdfViewer } from '../components/PdfViewer'
import { EntityPanel } from '../components/EntityPanel'
import { UploadZone } from '../components/UploadZone'
import { SettingsPanel } from '../components/SettingsPanel'
import { drawingApi } from '../api/drawing'
import type { TextBlock, DrawingInfo } from '../types'

export const SmartReview: React.FC = () => {
  const {
    drawings,
    selectedDrawing,
    currentPageBlocks,
    allEntities,
    loading,
    uploading,
    error,
    fetchDrawings,
    uploadDrawing,
    selectDrawing,
    deleteDrawing,
    fetchPageBlocks,
    fetchAllEntities,
    clearError,
  } = useDrawingStore()

  const [currentPage, setCurrentPage] = useState(1)
  const [activeBlockId, setActiveBlockId] = useState<string | null>(null)
  const [entityTab, setEntityTab] = useState<'current' | 'all'>('current')
  const [showSettings, setShowSettings] = useState(false)
  const [drawingOcrModes, setDrawingOcrModes] = useState<Record<string, boolean>>({}) // 记录每张图是否使用 OCR

  // 监听设置面板打开事件
  useEffect(() => {
    const handleOpenSettings = () => setShowSettings(true)
    window.addEventListener('open-settings', handleOpenSettings)
    return () => window.removeEventListener('open-settings', handleOpenSettings)
  }, [])

  // 初始加载图纸列表
  useEffect(() => {
    fetchDrawings()
  }, [])

  // 选中图纸时，加载第1页文字块 + 全部实体
  useEffect(() => {
    if (!selectedDrawing) return
    const useOcr = drawingOcrModes[selectedDrawing.id] ?? false
    // 更新 store 中的 useOcr 状态
    useDrawingStore.setState({ useOcr })
    setCurrentPage(1)
    setActiveBlockId(null)
    fetchPageBlocks(1)
    fetchAllEntities()
  }, [selectedDrawing?.id, drawingOcrModes])

  // 翻页时加载对应页文字块
  const handlePageChange = useCallback(async (p: number, targetBlockId?: string) => {
    setCurrentPage(p)
    // 如果指定了目标块 ID，在加载新页面后设置
    if (targetBlockId) {
      setActiveBlockId(targetBlockId)
    }
    if (selectedDrawing) {
      const blocks = await drawingApi.getPageBlocks(selectedDrawing.id, p)
      useDrawingStore.setState({ currentPageBlocks: blocks })
    }
  }, [selectedDrawing])

  // 点击实体定位
  const handleLocate = useCallback((block: TextBlock) => {
    // 若不在当前页则先切换页面
    if (block.page !== currentPage) {
      handlePageChange(block.page, block.id)
    } else {
      // 同页直接高亮
      setActiveBlockId(block.id)
    }
  }, [currentPage, handlePageChange])

  // 上传处理
  const handleUpload = async (file: File, useOcr: boolean) => {
    const info = await uploadDrawing(file, useOcr)
    if (info) {
      setDrawingOcrModes(prev => ({ ...prev, [info.id]: useOcr }))
      selectDrawing(info)
    }
  }

  // 切换 OCR 模式
  const handleToggleOcrMode = (drawing: DrawingInfo) => {
    const newMode = !drawingOcrModes[drawing.id]
    setDrawingOcrModes(prev => ({ ...prev, [drawing.id]: newMode }))
    
    // 如果是当前选中的图纸，立即更新数据
    if (selectedDrawing?.id === drawing.id) {
      selectDrawing(drawing)
    }
  }

  // 重新识别
  const handleReOcr = async (drawing: DrawingInfo) => {
    if (!window.confirm('确定要重新识别此图纸吗？这将清除上次识别结果。')) return

    // 清除缓存
    const { _pageBlocksCache, _entitiesCache } = useDrawingStore.getState()
    Object.keys(_pageBlocksCache).forEach(key => {
      if (key.startsWith(`${drawing.id}-`)) {
        delete _pageBlocksCache[key]
      }
    })
    if (_entitiesCache[drawing.id]) {
      delete _entitiesCache[drawing.id]
    }

    // 重新加载当前页和全部实体（强制重新 OCR）
    if (selectedDrawing?.id === drawing.id) {
      setCurrentPage(1)
      setActiveBlockId(null)

      // 先等待页面块加载完成（强制重新 OCR）
      await fetchPageBlocks(1, true)

      // 延迟一下再加载实体，避免并发渲染冲突
      await new Promise(resolve => setTimeout(resolve, 100))

      await fetchAllEntities()
    }
  }

  // 删除图纸
  const handleDelete = async (drawing: DrawingInfo, e: React.MouseEvent) => {
    e.stopPropagation()
    if (!window.confirm(`确认删除"${drawing.filename}"？`)) return
    await deleteDrawing(drawing.id)
  }

  const pdfUrl = selectedDrawing ? drawingApi.pdfUrl(selectedDrawing.id) : ''

  return (
    <>
      {/* ── OCR 处理加载提示 ── */}
      {loading && selectedDrawing && (
        <div style={{
          position: 'fixed',
          top: 0,
          left: 0,
          right: 0,
          bottom: 0,
          background: 'rgba(255, 255, 255, 0.9)',
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'center',
          justifyContent: 'center',
          zIndex: 1000,
        }}>
          <div style={{ fontSize: 48, marginBottom: 16 }}>🔍</div>
          <div style={{ fontSize: 18, fontWeight: 500, color: '#1677ff', marginBottom: 8 }}>
            OCR 识别处理中...
          </div>
          <div style={{ fontSize: 13, color: '#888', marginBottom: 24 }}>
            正在分析图纸文字，请耐心等待（预计 25-40 秒）
          </div>
          <div style={{
            width: 240,
            height: 4,
            background: '#f0f0f0',
            borderRadius: 2,
            overflow: 'hidden',
            position: 'relative',
          }}>
            <div className="ocr-loading-bar" style={{
              position: 'absolute',
              left: 0,
              top: 0,
              height: '100%',
              width: '40%',
              background: 'linear-gradient(90deg, #1677ff 0%, #40a9ff 100%)',
              borderRadius: 2,
            }} />
          </div>
        </div>
      )}

      {/* ── 主布局 ── */}
      <div style={{ display: 'flex', height: 'calc(100vh - 64px)', overflow: 'hidden' }}>

        {/* ── 左侧：图纸列表 ── */}
        <div style={{
          width: 260,
          borderRight: '1px solid #e8e8e8',
          display: 'flex',
          flexDirection: 'column',
          flexShrink: 0,
          background: '#fff',
        }}>
          <div style={{ padding: 12, borderBottom: '1px solid #f0f0f0' }}>
            <UploadZone uploading={uploading} onUpload={handleUpload} />
          </div>

          {error && (
            <div style={{ padding: '8px 12px', background: '#fff2f0', color: '#f5222d', fontSize: 12 }}>
              {error}
              <span
                onClick={clearError}
                style={{ cursor: 'pointer', marginLeft: 8, textDecoration: 'underline' }}
              >忽略</span>
            </div>
          )}

          <div style={{
            padding: '8px 12px',
            fontSize: 12,
            color: '#888',
            borderBottom: '1px solid #f0f0f0',
          }}>
            已上传图纸 ({drawings.length})
          </div>

          <div style={{ flex: 1, overflow: 'auto' }}>
            {drawings.length === 0 && !loading && (
              <div style={{ padding: 24, textAlign: 'center', color: '#ccc', fontSize: 13 }}>
                暂无图纸，请上传 PDF
              </div>
            )}
            {drawings.map((d) => {
              const isSelected = selectedDrawing?.id === d.id
              const useOcr = drawingOcrModes[d.id] ?? false
              return (
                <div
                  key={d.id}
                  style={{
                    padding: '10px 12px',
                    borderBottom: '1px solid #f5f5f5',
                    background: isSelected ? '#e6f4ff' : '#fff',
                    borderLeft: isSelected ? '3px solid #1677ff' : '3px solid transparent',
                  }}
                >
                  {/* 文件名行 */}
                  <div style={{ fontSize: 13, fontWeight: 500, wordBreak: 'break-all', marginBottom: 4, display: 'flex', alignItems: 'center', gap: 6 }}>
                    <span 
                      onClick={() => selectDrawing(d)}
                      style={{ cursor: 'pointer', flex: 1 }}
                    >
                      {d.filename.replace(/\.pdf$/i, '')}
                    </span>
                    {/* OCR 模式切换按钮 */}
                    <button
                      onClick={(e) => {
                        e.stopPropagation()
                        handleToggleOcrMode(d)
                      }}
                      title={useOcr ? '点击切换为原图模式' : '点击切换为 OCR 识别'}
                      style={{
                        fontSize: 10,
                        padding: '2px 6px',
                        border: '1px solid #d9d9d9',
                        background: useOcr ? '#1677ff' : '#fff',
                        color: useOcr ? '#fff' : '#666',
                        borderRadius: 3,
                        cursor: 'pointer',
                        whiteSpace: 'nowrap',
                      }}
                    >
                      {useOcr ? 'OCR识别' : '原图'}
                    </button>
                  </div>
                  <div style={{ fontSize: 11, color: '#999', display: 'flex', justifyContent: 'space-between' }}>
                    <span>{d.meta.drawing_no || '—'}</span>
                    <span>{d.total_pages} 页</span>
                  </div>
                  <div style={{ fontSize: 11, color: '#bbb', marginTop: 2, display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                    <span>{(d.file_size / 1024).toFixed(0)} KB</span>
                    {isSelected && (
                      <button
                        onClick={(e) => {
                          e.stopPropagation()
                          handleReOcr(d)
                        }}
                        style={{
                          fontSize: 10,
                          padding: '2px 6px',
                          border: '1px solid #faad14',
                          background: '#fff',
                          color: '#faad14',
                          borderRadius: 3,
                          cursor: 'pointer',
                        }}
                      >
                        重新识别
                      </button>
                    )}
                    {!isSelected && (
                      <span
                        onClick={(e) => handleDelete(d, e)}
                        style={{ color: '#f5222d', cursor: 'pointer' }}
                      >删除</span>
                    )}
                  </div>
                </div>
              )
            })}
          </div>
        </div>

        {/* ── 中间：PDF 查看器 ── */}
        <div style={{ flex: 1, overflow: 'hidden', display: 'flex', flexDirection: 'column' }}>
          {selectedDrawing ? (
            <PdfViewer
              pdfUrl={pdfUrl}
              pageNumber={currentPage}
              totalPages={selectedDrawing.total_pages}
              blocks={currentPageBlocks}
              highlightBlockId={activeBlockId}
              onPageChange={handlePageChange}
              onBlockClick={(block) => {
                setActiveBlockId(block.id)
                setEntityTab('current')
              }}
            />
          ) : (
            <div style={{
              flex: 1,
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              color: '#bbb',
              flexDirection: 'column',
              gap: 12,
            }}>
              <div style={{ fontSize: 48 }}>📐</div>
              <div style={{ fontSize: 16 }}>请从左侧选择或上传图纸</div>
            </div>
          )}
        </div>

        {/* ── 右侧：实体面板 ── */}
        <div style={{ width: 320, flexShrink: 0, overflow: 'hidden', display: 'flex', flexDirection: 'column' }}>
          <EntityPanel
            meta={selectedDrawing?.meta ?? allEntities?.meta ?? null}
            blocks={currentPageBlocks}
            allEntityMap={allEntities?.by_category ?? {}}
            activeBlockId={activeBlockId}
            onLocate={handleLocate}
            onTabChange={setEntityTab}
            activeTab={entityTab}
          />
        </div>
      </div>

      {/* ── 设置面板 ── */}
      {showSettings && <SettingsPanel onClose={() => setShowSettings(false)} />}
    </>
  )
}

