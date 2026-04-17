import apiClient from './client'
import type { DrawingInfo, TextBlock, EntitiesResult, PageSize } from '../types'

export const drawingApi = {
  /** 上传 PDF，返回图纸信息（含提取的元数据） */
  upload: async (file: File, useOcr: boolean = false): Promise<DrawingInfo> => {
    const form = new FormData()
    form.append('file', file)
    form.append('use_ocr', useOcr.toString())
    const res = await apiClient.post<DrawingInfo>('/drawings/upload', form, {
      headers: { 'Content-Type': 'multipart/form-data' },
      params: { use_ocr: useOcr },
    })
    return res.data
  },

  /** 获取所有已上传图纸 */
  listDrawings: async (): Promise<DrawingInfo[]> => {
    const res = await apiClient.get<DrawingInfo[]>('/drawings')
    return res.data
  },

  /** 获取单张图纸信息 */
  getDrawing: async (id: string): Promise<DrawingInfo> => {
    const res = await apiClient.get<DrawingInfo>(`/drawings/${id}`)
    return res.data
  },

  /** 删除图纸 */
  deleteDrawing: async (id: string): Promise<void> => {
    await apiClient.delete(`/drawings/${id}`)
  },

  /** 获取页面文字块（真实提取，含坐标） */
  getPageBlocks: async (drawingId: string, page: number, useOcr: boolean = false, reOcr: boolean = false): Promise<TextBlock[]> => {
    const res = await apiClient.get<TextBlock[]>(
      `/drawings/${drawingId}/pages/${page}/blocks`,
      { params: { use_ocr: useOcr, reocr: reOcr } }
    )
    return res.data
  },

  /** 获取页面原始尺寸 */
  getPageSize: async (drawingId: string, page: number): Promise<PageSize> => {
    const res = await apiClient.get<PageSize>(
      `/drawings/${drawingId}/pages/${page}/size`
    )
    return res.data
  },

  /** 获取全部实体汇总（所有页） */
  getAllEntities: async (drawingId: string, useOcr: boolean = false): Promise<EntitiesResult> => {
    const res = await apiClient.get<EntitiesResult>(`/drawings/${drawingId}/entities`,
      { params: { use_ocr: useOcr } }
    )
    return res.data
  },

  /** PDF 文件 URL（直接给 PDF.js 用） */
  pdfUrl: (drawingId: string) => `/api/drawings/${drawingId}/pdf`,

  /** 获取 OCR 配置 */
  getOcrConfig: async (): Promise<OcrConfig> => {
    const res = await apiClient.get<OcrConfig>('/settings/ocr')
    return res.data
  },

  /** 更新 OCR 配置 */
  updateOcrConfig: async (config: OcrConfig): Promise<{ message: string; config: OcrConfig }> => {
    const res = await apiClient.post<{ message: string; config: OcrConfig }>('/settings/ocr', config)
    return res.data
  },
}
