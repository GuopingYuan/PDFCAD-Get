/**
 * EntityPanel — 实体列表面板
 * 显示当前页或全部实体，点击某一行 → 触发 onLocate → PdfViewer 高亮并滚动定位
 */
import React, { useState, useMemo } from 'react'
import type { TextBlock, DrawingMeta, BlockCategory } from '../types'

const CATEGORY_LABEL: Record<string, string> = {
  title:      '标题',
  drawing_no: '图号',
  dimension:  '尺寸标注',
  annotation: '文字标注',
  text:       '普通文字',
}

const CATEGORY_COLOR: Record<string, string> = {
  title:      '#fa541c',
  drawing_no: '#1677ff',
  dimension:  '#52c41a',
  annotation: '#722ed1',
  text:       '#faad14',
}

interface EntityPanelProps {
  meta: DrawingMeta | null
  blocks: TextBlock[]
  allEntityMap: Record<string, TextBlock[]>  // 全部页的分类实体
  activeBlockId: string | null
  onLocate: (block: TextBlock) => void
  onTabChange: (tab: 'current' | 'all') => void
  activeTab: 'current' | 'all'
}

export const EntityPanel: React.FC<EntityPanelProps> = ({
  meta,
  blocks,
  allEntityMap,
  activeBlockId,
  onLocate,
  onTabChange,
  activeTab,
}) => {
  const [filterCategory, setFilterCategory] = useState<string>('all')
  const [searchText, setSearchText] = useState('')

  // 全部实体展平
  const allBlocks = useMemo(() => {
    return Object.values(allEntityMap).flat()
  }, [allEntityMap])

  const sourceBlocks = activeTab === 'current' ? blocks : allBlocks

  const filtered = useMemo(() => {
    return sourceBlocks.filter((b) => {
      if (filterCategory !== 'all' && b.category !== filterCategory) return false
      if (searchText && !b.text.includes(searchText)) return false
      return true
    })
  }, [sourceBlocks, filterCategory, searchText])

  const categories = useMemo(() => {
    const cats = new Set(sourceBlocks.map((b) => b.category))
    return Array.from(cats)
  }, [sourceBlocks])

  return (
    <div style={{
      height: '100%',
      display: 'flex',
      flexDirection: 'column',
      background: '#fff',
      borderLeft: '1px solid #e8e8e8',
    }}>
      {/* 图纸元数据 */}
      {meta && (
        <div style={{
          padding: '12px 16px',
          borderBottom: '1px solid #f0f0f0',
          background: '#fafafa',
        }}>
          <div style={{ fontWeight: 600, fontSize: 14, marginBottom: 8 }}>图纸信息</div>
          {[
            ['图名', meta.drawing_name],
            ['图号', meta.drawing_no],
            ['工程', meta.project_name],
            ['比例', meta.scale],
            ['日期', meta.date],
            ['设计', meta.designer],
          ].filter(([, v]) => v).map(([label, value]) => (
            <div key={label as string} style={{ fontSize: 12, lineHeight: '22px', display: 'flex', gap: 6 }}>
              <span style={{ color: '#888', minWidth: 32 }}>{label}:</span>
              <span style={{ color: '#333', wordBreak: 'break-all' }}>{value}</span>
            </div>
          ))}
        </div>
      )}

      {/* Tab 切换 */}
      <div style={{ display: 'flex', borderBottom: '1px solid #e8e8e8' }}>
        {(['current', 'all'] as const).map((tab) => (
          <button
            key={tab}
            onClick={() => onTabChange(tab)}
            style={{
              flex: 1,
              padding: '8px 0',
              border: 'none',
              background: activeTab === tab ? '#1677ff' : '#fff',
              color: activeTab === tab ? '#fff' : '#333',
              cursor: 'pointer',
              fontSize: 13,
              fontWeight: activeTab === tab ? 600 : 400,
            }}
          >
            {tab === 'current' ? `当前页 (${blocks.length})` : `全部 (${allBlocks.length})`}
          </button>
        ))}
      </div>

      {/* 过滤 */}
      <div style={{ padding: '8px 12px', borderBottom: '1px solid #f0f0f0', display: 'flex', gap: 8, flexWrap: 'wrap' }}>
        <input
          placeholder="搜索文字内容…"
          value={searchText}
          onChange={(e) => setSearchText(e.target.value)}
          style={{ flex: 1, minWidth: 100, padding: '4px 8px', border: '1px solid #d9d9d9', borderRadius: 4, fontSize: 12 }}
        />
        <select
          value={filterCategory}
          onChange={(e) => setFilterCategory(e.target.value)}
          style={{ padding: '4px 8px', border: '1px solid #d9d9d9', borderRadius: 4, fontSize: 12 }}
        >
          <option value="all">全部类别</option>
          {categories.map((c) => (
            <option key={c} value={c}>{CATEGORY_LABEL[c] ?? c}</option>
          ))}
        </select>
      </div>

      {/* 列表 */}
      <div style={{ flex: 1, overflow: 'auto' }}>
        {filtered.length === 0 ? (
          <div style={{ textAlign: 'center', color: '#bbb', padding: 40 }}>暂无数据</div>
        ) : (
          filtered.map((block) => {
            const isActive = block.id === activeBlockId
            const color = CATEGORY_COLOR[block.category] ?? '#666'
            return (
              <div
                key={block.id}
                onClick={() => onLocate(block)}
                style={{
                  padding: '8px 12px',
                  borderBottom: '1px solid #f5f5f5',
                  cursor: 'pointer',
                  background: isActive ? '#e6f4ff' : '#fff',
                  borderLeft: isActive ? `3px solid ${color}` : '3px solid transparent',
                  transition: 'background 0.15s',
                }}
              >
                <div style={{ display: 'flex', alignItems: 'center', gap: 6, marginBottom: 4 }}>
                  <span style={{
                    fontSize: 10,
                    padding: '1px 5px',
                    borderRadius: 3,
                    background: color,
                    color: '#fff',
                    flexShrink: 0,
                  }}>
                    {CATEGORY_LABEL[block.category] ?? block.category}
                  </span>
                  {activeTab === 'all' && (
                    <span style={{ fontSize: 10, color: '#999' }}>P{block.page}</span>
                  )}
                  <span style={{ fontSize: 11, color: '#888', marginLeft: 'auto' }}>
                    {block.font_size.toFixed(1)}pt
                  </span>
                  {block.confidence !== undefined && (
                    <span style={{
                      fontSize: 10,
                      color: block.confidence >= 0.8 ? '#52c41a' : block.confidence >= 0.5 ? '#faad14' : '#f5222d',
                      background: '#f5f5f5',
                      padding: '1px 5px',
                      borderRadius: 3,
                    }}>
                      {(block.confidence * 100).toFixed(0)}%
                    </span>
                  )}
                </div>
                <div style={{
                  fontSize: 13,
                  color: '#222',
                  wordBreak: 'break-all',
                  lineHeight: '18px',
                }}>
                  {block.text}
                </div>
              </div>
            )
          })
        )}
      </div>

      {/* 底部统计 */}
      <div style={{
        padding: '6px 12px',
        borderTop: '1px solid #e8e8e8',
        fontSize: 12,
        color: '#999',
        background: '#fafafa',
      }}>
        共 {filtered.length} 条 {filterCategory !== 'all' || searchText ? `（已过滤）` : ''}
      </div>
    </div>
  )
}
