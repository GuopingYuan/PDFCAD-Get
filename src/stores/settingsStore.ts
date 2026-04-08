import { create } from 'zustand'
import { persist } from 'zustand/middleware'
import type { OcrConfig } from '../types/ocr'
import { DEFAULT_OCR_CONFIG } from '../types/ocr'
import { drawingApi } from '../api/drawing'

interface SettingsState {
  // OCR 配置
  ocrConfig: OcrConfig
  isLoading: boolean

  // 操作
  setOcrConfig: (config: OcrConfig) => void
  updateEasyocrConfig: (key: keyof OcrConfig['easyocr'], value: any) => void
  applyPreset: (presetName: 'high_precision' | 'fast' | 'table' | 'default') => void
  resetToDefault: () => void
  syncToBackend: () => Promise<void>
  loadFromBackend: () => Promise<void>
}

export const useSettingsStore = create<SettingsState>()(
  persist(
    (set, get) => ({
      ocrConfig: JSON.parse(JSON.stringify(DEFAULT_OCR_CONFIG)),
      isLoading: false,

      setOcrConfig: (config) => {
        set({ ocrConfig: config })
      },

      updateEasyocrConfig: (key, value) => {
        set((state) => ({
          ocrConfig: {
            ...state.ocrConfig,
            easyocr: {
              ...state.ocrConfig.easyocr,
              [key]: value,
            }
          }
        }))
      },

      applyPreset: (presetName) => {
        import('../types/ocr').then(({ OCR_PRESETS }) => {
          const preset = OCR_PRESETS[presetName]
          if (preset) {
            const newConfig = JSON.parse(JSON.stringify(preset))
            set({ ocrConfig: newConfig })
          }
        })
      },

      resetToDefault: () => {
        set({ ocrConfig: JSON.parse(JSON.stringify(DEFAULT_OCR_CONFIG)) })
      },

      syncToBackend: async () => {
        set({ isLoading: true })
        try {
          const { ocrConfig } = get()
          await drawingApi.updateOcrConfig(ocrConfig)
          console.log('[设置] OCR 配置已同步到后端')
        } catch (error) {
          console.error('[设置] 同步配置到后端失败:', error)
        } finally {
          set({ isLoading: false })
        }
      },

      loadFromBackend: async () => {
        set({ isLoading: true })
        try {
          const backendConfig = await drawingApi.getOcrConfig()
          set({ ocrConfig: backendConfig })
          console.log('[设置] 已从后端加载 OCR 配置')
        } catch (error) {
          console.error('[设置] 从后端加载配置失败:', error)
        } finally {
          set({ isLoading: false })
        }
      },
    }),
    {
      name: 'pdfcad-settings', // localStorage key
      partialize: (state) => ({ ocrConfig: state.ocrConfig }),
    }
  )
)
