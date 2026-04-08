import request from '../utils/request'
import type {
  Project,
  DrawingSet,
  Drawing,
  DrawingPage,
  DrawingEntity,
  BridgeEntity,
  ConflictItem,
  QuantityItem,
  PageInfo,
  ProcessTask,
} from '../types'

// ===== 项目 API =====
export const projectApi = {
  list: (params?: { page?: number; size?: number; keyword?: string }) =>
    request.get<PageInfo<Project>>('/projects', { params }),

  get: (id: number) => request.get<Project>(`/projects/${id}`),

  create: (data: Partial<Project>) => request.post<Project>('/projects', data),

  update: (id: number, data: Partial<Project>) =>
    request.put<Project>(`/projects/${id}`, data),

  delete: (id: number) => request.delete(`/projects/${id}`),
}

// ===== 图纸集 API =====
export const drawingSetApi = {
  list: (projectId: number) =>
    request.get<DrawingSet[]>(`/projects/${projectId}/drawing-sets`),

  get: (id: number) => request.get<DrawingSet>(`/drawing-sets/${id}`),

  create: (projectId: number, data: { name: string }) =>
    request.post<DrawingSet>(`/projects/${projectId}/drawing-sets`, data),

  delete: (id: number) => request.delete(`/drawing-sets/${id}`),

  // 上传图纸文件到图纸集
  uploadDrawings: (
    setId: number,
    files: File[],
    onProgress?: (percent: number) => void
  ) => {
    const formData = new FormData()
    files.forEach((f) => formData.append('files', f))
    return request.post<Drawing[]>(`/drawing-sets/${setId}/drawings`, formData, {
      headers: { 'Content-Type': 'multipart/form-data' },
      onUploadProgress: (e) => {
        if (e.total) onProgress?.(Math.round((e.loaded * 100) / e.total))
      },
    })
  },

  // 触发处理
  startProcess: (setId: number) =>
    request.post<ProcessTask>(`/drawing-sets/${setId}/process`),

  // 获取处理任务状态（用图纸集 ID 查询，后端接口：GET /drawing-sets/{setId}/task-status）
  getTaskStatus: (setId: number) =>
    request.get<ProcessTask>(`/drawing-sets/${setId}/task-status`),
}

// ===== 图纸 API =====
export const drawingApi = {
  list: (setId: number) => request.get<Drawing[]>(`/drawing-sets/${setId}/drawings`),

  get: (id: number) => request.get<Drawing>(`/drawings/${id}`),

  getPages: (drawingId: number) =>
    request.get<DrawingPage[]>(`/drawings/${drawingId}/pages`),

  // 获取图纸 PDF 流的 URL（用于 PdfViewer 预览）
  getPdfUrl: (drawingId: number) => `/api/drawings/${drawingId}/pdf`,

  // 获取某页的 PDF URL
  getPagePdfUrl: (pageId: number) => `/api/drawing-pages/${pageId}/pdf`,

  getThumbnailUrl: (pageId: number) => `/api/drawing-pages/${pageId}/thumbnail`,

  // 获取图纸所有提取实体（含 bbox 坐标）
  getEntities: (drawingId: number) =>
    request.get<DrawingEntity[]>(`/drawings/${drawingId}/entities`),

  // 获取某页的提取实体
  getPageEntities: (drawingId: number, pageNum: number) =>
    request.get<DrawingEntity[]>(`/drawings/${drawingId}/pages/${pageNum}/entities`),
}

// ===== 实体 API =====
export const entityApi = {
  list: (
    projectId: number,
    params?: {
      entityType?: string
      entityName?: string
      page?: number
      size?: number
    }
  ) => request.get<PageInfo<BridgeEntity>>(`/projects/${projectId}/entities`, { params }),

  update: (id: number, data: { value: number; unit: string }) =>
    request.put<BridgeEntity>(`/entities/${id}`, data),
}

// ===== 冲突检测 API =====
export const conflictApi = {
  list: (
    projectId: number,
    params?: {
      severity?: string
      status?: string
      page?: number
      size?: number
    }
  ) =>
    request.get<PageInfo<ConflictItem>>(`/projects/${projectId}/conflicts`, { params }),

  update: (
    id: number,
    data: { status: 'confirmed' | 'ignored'; reviewerNote?: string }
  ) => request.put<ConflictItem>(`/conflicts/${id}`, data),

  // 运行冲突检测
  runCheck: (projectId: number) =>
    request.post<ProcessTask>(`/projects/${projectId}/conflicts/check`),

  // 导出审查报告
  exportReport: (projectId: number) =>
    request.get(`/projects/${projectId}/conflicts/report`, { responseType: 'blob' }),

  getSummary: (projectId: number) =>
    request.get<{
      total: number
      error: number
      warning: number
      info: number
      open: number
      confirmed: number
      ignored: number
    }>(`/projects/${projectId}/conflicts/summary`),
}

// ===== 工程量 API =====
export const quantityApi = {
  list: (projectId: number, params?: { componentType?: string }) =>
    request.get<QuantityItem[]>(`/projects/${projectId}/quantities`, { params }),

  update: (id: number, data: { quantity: number }) =>
    request.put<QuantityItem>(`/quantities/${id}`, data),

  // 重新计算
  recalculate: (projectId: number) =>
    request.post<ProcessTask>(`/projects/${projectId}/quantities/calculate`),

  // 导出 Excel
  exportExcel: (projectId: number) =>
    request.get(`/projects/${projectId}/quantities/export`, { responseType: 'blob' }),

  getSummary: (projectId: number) =>
    request.get<{
      componentTypes: string[]
      totalByType: Record<string, { quantity: number; unit: string }>
    }>(`/projects/${projectId}/quantities/summary`),
}
