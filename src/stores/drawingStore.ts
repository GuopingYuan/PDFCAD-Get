import { create } from 'zustand'
import type { DrawingInfo, TextBlock, EntitiesResult } from '../types'
import { drawingApi } from '../api/drawing'

interface DrawingStore {
  drawings: DrawingInfo[]
  selectedDrawing: DrawingInfo | null
  currentPageBlocks: TextBlock[]  // 当前页面实时提取的文字块
  allEntities: EntitiesResult | null
  loading: boolean
  uploading: boolean
  error: string | null
  useOcr: boolean  // 当前图纸是否使用 OCR
  _pageBlocksCache: Record<string, TextBlock[]>  // 页面块缓存 {drawingId-page-useOcr: blocks}
  _entitiesCache: Record<string, EntitiesResult>  // 实体缓存 {drawingId-useOcr: entities}

  // ─── Actions ───────────────────────────────────────────
  fetchDrawings: () => Promise<void>
  uploadDrawing: (file: File, useOcr: boolean) => Promise<DrawingInfo | null>
  selectDrawing: (drawing: DrawingInfo) => void
  deleteDrawing: (id: string) => Promise<void>
  fetchPageBlocks: (page: number) => Promise<void>
  fetchAllEntities: () => Promise<void>
  clearError: () => void
}

export const useDrawingStore = create<DrawingStore>((set, get) => ({
  drawings: [],
  selectedDrawing: null,
  currentPageBlocks: [],
  allEntities: null,
  loading: false,
  uploading: false,
  error: null,
  useOcr: false,
  _pageBlocksCache: {},
  _entitiesCache: {},

  fetchDrawings: async () => {
    set({ loading: true, error: null })
    try {
      const list = await drawingApi.listDrawings()
      set({ drawings: list, loading: false })
    } catch (e: any) {
      set({ error: '获取图纸列表失败', loading: false })
    }
  },

  uploadDrawing: async (file: File, useOcr: boolean) => {
    set({ uploading: true, error: null, useOcr })
    try {
      const info = await drawingApi.upload(file, useOcr)
      set((s) => ({
        drawings: [info, ...s.drawings],
        uploading: false,
      }))
      return info
    } catch (e: any) {
      const msg = e?.response?.data?.detail || '上传失败'
      set({ error: msg, uploading: false })
      return null
    }
  },

  selectDrawing: (drawing) => {
    set({ selectedDrawing: drawing, currentPageBlocks: [], allEntities: null })
  },

  deleteDrawing: async (id: string) => {
    await drawingApi.deleteDrawing(id)
    set((s) => ({
      drawings: s.drawings.filter((d) => d.id !== id),
      selectedDrawing: s.selectedDrawing?.id === id ? null : s.selectedDrawing,
    }))
  },

  fetchPageBlocks: async (page: number, reOcr: boolean = false) => {
    const { selectedDrawing, useOcr, _pageBlocksCache } = get()
    if (!selectedDrawing) return

    // 生成缓存键（含 reOcr，防止强制重识别的结果也被缓存）
    const cacheKey = `${selectedDrawing.id}-${page}-${useOcr}-reocr${reOcr}`

    // 强制重新 OCR 时不读缓存
    if (reOcr) {
      set({ loading: true })
      try {
        const blocks = await drawingApi.getPageBlocks(selectedDrawing.id, page, useOcr, reOcr)
        set((s) => ({
          currentPageBlocks: blocks,
          loading: false,
          _pageBlocksCache: { ...s._pageBlocksCache, [cacheKey]: blocks },
        }))
        return
      } catch (e: any) {
        set({ loading: false })
        throw e
      }
    }

    // 正常流程：使用缓存
    if (_pageBlocksCache[cacheKey]) {
      set({ currentPageBlocks: _pageBlocksCache[cacheKey] })
      return
    }

    set({ loading: true })
    try {
      const blocks = await drawingApi.getPageBlocks(selectedDrawing.id, page, useOcr)
      // 缓存结果
      set((s) => ({
        currentPageBlocks: blocks,
        loading: false,
        _pageBlocksCache: { ...s._pageBlocksCache, [cacheKey]: blocks },
      }))
    } catch (e: any) {
      set({ currentPageBlocks: [], loading: false })
    }
  },

  fetchAllEntities: async () => {
    const { selectedDrawing, useOcr, _entitiesCache } = get()
    if (!selectedDrawing) return

    // 生成缓存键
    const cacheKey = `${selectedDrawing.id}-${useOcr}`

    // 如果已缓存，直接使用
    if (_entitiesCache[cacheKey]) {
      set({ allEntities: _entitiesCache[cacheKey] })
      return
    }

    set({ loading: true })
    try {
      const result = await drawingApi.getAllEntities(selectedDrawing.id, useOcr)
      // 缓存结果
      set((s) => ({
        allEntities: result,
        loading: false,
        _entitiesCache: { ...s._entitiesCache, [cacheKey]: result },
      }))
    } catch (e: any) {
      set({ loading: false })
    }
  },

  clearError: () => set({ error: null }),
}))
