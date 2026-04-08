import React, { useState } from 'react'
import { useSettingsStore } from '../stores/settingsStore'
import { OcrConfig } from '../types/ocr'
import { OCR_PRESETS } from '../types/ocr'
import { drawingApi } from '../api/drawing'
import type { OcrConfig as OcrConfigType } from '../types/ocr'

interface SettingsPanelProps {
  onClose: () => void
}

export const SettingsPanel: React.FC<SettingsPanelProps> = ({ onClose }) => {
  const { ocrConfig, setOcrConfig, updateEasyocrConfig, applyPreset, resetToDefault } = useSettingsStore()
  const [activeTab, setActiveTab] = useState<'engine' | 'easyocr' | 'presets'>('easyocr')
  const [saving, setSaving] = useState(false)

  const handleNumericChange = (key: keyof OcrConfig['easyocr'], value: string) => {
    const numValue = parseFloat(value)
    if (!isNaN(numValue)) {
      updateEasyocrConfig(key, numValue)
    }
  }

  const handleApplyPreset = (presetName: keyof typeof OCR_PRESETS) => {
    applyPreset(presetName)
  }

  const handleSave = async () => {
    setSaving(true)
    try {
      await drawingApi.updateOcrConfig(ocrConfig)
      onClose()
    } catch (err) {
      console.error('保存设置失败:', err)
      alert('保存失败，请重试')
    } finally {
      setSaving(false)
    }
  }

  return (
    <div style={{
      position: 'fixed',
      top: 0,
      left: 0,
      right: 0,
      bottom: 0,
      backgroundColor: 'rgba(0,0,0,0.5)',
      display: 'flex',
      alignItems: 'center',
      justifyContent: 'center',
      zIndex: 1000,
    }}>
      <div style={{
        backgroundColor: 'white',
        borderRadius: '8px',
        width: '800px',
        maxWidth: '90%',
        maxHeight: '90vh',
        display: 'flex',
        flexDirection: 'column',
      }}>
        {/* 标题栏 */}
        <div style={{
          padding: '16px 24px',
          borderBottom: '1px solid #e5e7eb',
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center',
        }}>
          <h2 style={{ margin: 0, fontSize: '18px', fontWeight: 600 }}>系统设置</h2>
          <button
            onClick={onClose}
            style={{
              border: 'none',
              background: 'none',
              fontSize: '24px',
              cursor: 'pointer',
              color: '#6b7280',
            }}
          >
            ×
          </button>
        </div>

        {/* 选项卡 */}
        <div style={{
          display: 'flex',
          borderBottom: '1px solid #e5e7eb',
          backgroundColor: '#f9fafb',
        }}>
          <button
            onClick={() => setActiveTab('engine')}
            style={{
              padding: '12px 24px',
              border: 'none',
              background: activeTab === 'engine' ? 'white' : 'transparent',
              borderBottom: activeTab === 'engine' ? '2px solid #3b82f6' : 'none',
              cursor: 'pointer',
              fontWeight: activeTab === 'engine' ? 600 : 400,
              color: activeTab === 'engine' ? '#3b82f6' : '#6b7280',
            }}
          >
            OCR 引擎
          </button>
          <button
            onClick={() => setActiveTab('easyocr')}
            style={{
              padding: '12px 24px',
              border: 'none',
              background: activeTab === 'easyocr' ? 'white' : 'transparent',
              borderBottom: activeTab === 'easyocr' ? '2px solid #3b82f6' : 'none',
              cursor: 'pointer',
              fontWeight: activeTab === 'easyocr' ? 600 : 400,
              color: activeTab === 'easyocr' ? '#3b82f6' : '#6b7280',
            }}
          >
            EasyOCR 参数
          </button>
          <button
            onClick={() => setActiveTab('presets')}
            style={{
              padding: '12px 24px',
              border: 'none',
              background: activeTab === 'presets' ? 'white' : 'transparent',
              borderBottom: activeTab === 'presets' ? '2px solid #3b82f6' : 'none',
              cursor: 'pointer',
              fontWeight: activeTab === 'presets' ? 600 : 400,
              color: activeTab === 'presets' ? '#3b82f6' : '#6b7280',
            }}
          >
            预设配置
          </button>
        </div>

        {/* 内容区域 */}
        <div style={{ padding: '24px', overflowY: 'auto', flex: 1 }}>

          {/* OCR 引擎选择 */}
          {activeTab === 'engine' && (
            <div>
              <h3 style={{ marginTop: 0, marginBottom: '20px' }}>OCR 引擎选择</h3>
              <div style={{
                border: '1px solid #e5e7eb',
                borderRadius: '6px',
                padding: '16px',
              }}>
                <label style={{ display: 'flex', alignItems: 'center', marginBottom: '12px', cursor: 'pointer' }}>
                  <input
                    type="radio"
                    name="engine"
                    value="easyocr"
                    checked={ocrConfig.engine === 'easyocr'}
                    onChange={(e) => setOcrConfig({ ...ocrConfig, engine: e.target.value as any })}
                    style={{ marginRight: '8px' }}
                  />
                  <strong>EasyOCR</strong>
                  <span style={{ marginLeft: '12px', color: '#6b7280', fontSize: '14px' }}>
                    当前支持，适合中英文混合识别
                  </span>
                </label>
                <label style={{ display: 'flex', alignItems: 'center', marginBottom: '12px', cursor: 'pointer', opacity: 0.6 }}>
                  <input
                    type="radio"
                    name="engine"
                    value="paddleocr"
                    checked={ocrConfig.engine === 'paddleocr'}
                    onChange={(e) => setOcrConfig({ ...ocrConfig, engine: e.target.value as any })}
                    style={{ marginRight: '8px' }}
                    disabled
                  />
                  <strong>PaddleOCR</strong>
                  <span style={{ marginLeft: '12px', color: '#6b7280', fontSize: '14px' }}>
                    即将支持，更高识别精度
                  </span>
                </label>
                <label style={{ display: 'flex', alignItems: 'center', cursor: 'pointer', opacity: 0.6 }}>
                  <input
                    type="radio"
                    name="engine"
                    value="ai"
                    checked={ocrConfig.engine === 'ai'}
                    onChange={(e) => setOcrConfig({ ...ocrConfig, engine: e.target.value as any })}
                    style={{ marginRight: '8px' }}
                    disabled
                  />
                  <strong>AI 模型</strong>
                  <span style={{ marginLeft: '12px', color: '#6b7280', fontSize: '14px' }}>
                    即将支持，端到端大模型识别
                  </span>
                </label>
              </div>
            </div>
          )}

          {/* EasyOCR 参数 */}
          {activeTab === 'easyocr' && (
            <div>
              <h3 style={{ marginTop: 0, marginBottom: '20px' }}>EasyOCR 参数设置</h3>

              <div style={{ marginBottom: '24px' }}>
                <SettingItem
                  label="段落识别模式"
                  value={ocrConfig.easyocr.paragraph}
                  type="boolean"
                  onChange={(val) => updateEasyocrConfig('paragraph', val)}
                  description="开启后将连续文字合并成大框，关闭则每行独立识别。当前这个参数控制大框 vs 小框的关键！"
                  hint="❗大框问题的根源：paragraph=True 时会合并，建议切换到 False 测试"
                />
              </div>

              <div style={{ marginBottom: '24px' }}>
                <SettingItem
                  label="文字检测阈值"
                  value={ocrConfig.easyocr.text_threshold}
                  type="number"
                  min={0.1}
                  max={0.9}
                  step={0.05}
                  onChange={(val) => updateEasyocrConfig('text_threshold', val)}
                  description="控制文字区域检测的敏感度。值越小越容易检测到文字，但可能增加误检。"
                />
              </div>

              <div style={{ marginBottom: '24px' }}>
                <SettingItem
                  label="低质量文字阈值"
                  value={ocrConfig.easyocr.low_text}
                  type="number"
                  min={0.05}
                  max={0.5}
                  step={0.05}
                  onChange={(val) => updateEasyocrConfig('low_text', val)}
                  description="对模糊/低质量文字的宽容度。值越小对低质量文字越宽容。"
                />
              </div>

              <div style={{ marginBottom: '24px' }}>
                <SettingItem
                  label="文字连接阈值"
                  value={ocrConfig.easyocr.link_threshold}
                  type="number"
                  min={0.1}
                  max={0.9}
                  step={0.05}
                  onChange={(val) => updateEasyocrConfig('link_threshold', val)}
                  description="⚠️控制文字行/单词之间的合并。值越大越容易合并成大框。"
                  hint="⚠️这是控制大框/小框的关键参数！建议值：0.15（小框）- 0.4（大框）"
                />
              </div>

              <div style={{ marginBottom: '24px' }}>
                <SettingItem
                  label="置信度过滤阈值"
                  value={ocrConfig.easyocr.confidence_threshold}
                  type="number"
                  min={0}
                  max={0.9}
                  step={0.05}
                  onChange={(val) => updateEasyocrConfig('confidence_threshold', val)}
                  description="低于此置信度的识别结果将被丢弃。注意：paragraph=True 时此参数无效。"
                />
              </div>

              <div style={{ marginBottom: '24px' }}>
                <SettingItem
                  label="渲染倍率"
                  value={ocrConfig.easyocr.zoom}
                  type="number"
                  min={1}
                  max={5}
                  step={1}
                  onChange={(val) => updateEasyocrConfig('zoom', val)}
                  description="控制 PDF 渲染分辨率。值越大小字识别越好，但速度越慢、内存占用越大。"
                />
              </div>

              <h4 style={{ margin: '20px 0 12px', fontSize: '16px', fontWeight: 600 }}>分块识别设置</h4>

              <div style={{ marginBottom: '24px' }}>
                <SettingItem
                  label="启用分块识别"
                  value={ocrConfig.easyocr.enable_tiling}
                  type="boolean"
                  onChange={(val) => updateEasyocrConfig('enable_tiling', val)}
                  description="对大图纸启用分块裁图识别，提高边缘区域识别精度。"
                />
              </div>

              {ocrConfig.easyocr.enable_tiling && (
                <>
                  <div style={{ marginBottom: '24px' }}>
                    <SettingItem
                      label="分块列数"
                      value={ocrConfig.easyocr.tile_cols}
                      type="number"
                      min={2}
                      max={5}
                      step={1}
                      onChange={(val) => updateEasyocrConfig('tile_cols', val)}
                      description="水平方向分块数量。"
                    />
                  </div>

                  <div style={{ marginBottom: '24px' }}>
                    <SettingItem
                      label="分块行数"
                      value={ocrConfig.easyocr.tile_rows}
                      type="number"
                      min={2}
                      max={5}
                      step={1}
                      onChange={(val) => updateEasyocrConfig('tile_rows', val)}
                      description="垂直方向分块数量。"
                    />
                  </div>

                  <div style={{ marginBottom: '24px' }}>
                    <SettingItem
                      label="分块重叠比例"
                      value={ocrConfig.easyocr.tile_overlap}
                      type="number"
                      min={0}
                      max={0.5}
                      step={0.05}
                      onChange={(val) => updateEasyocrConfig('tile_overlap', val)}
                      description="分块之间的重叠比例，避免边缘文字被切断。"
                    />
                  </div>
                </>
              )}

              <div style={{ marginBottom: '24px' }}>
                <SettingItem
                  label="启用图像增强"
                  value={ocrConfig.easyocr.enable_enhance}
                  type="boolean"
                  onChange={(val) => updateEasyocrConfig('enable_enhance', val)}
                  description="启用对比度增强和锐化，提高低质量图纸识别率。"
                />
              </div>
            </div>
          )}

          {/* 预设配置 */}
          {activeTab === 'presets' && (
            <div>
              <h3 style={{ marginTop: 0, marginBottom: '20px' }}>预设配置模板</h3>
              <p style={{ color: '#6b7280', marginBottom: '20px' }}>
                快速应用预设的参数组合，适合不同的使用场景。
              </p>

              <div style={{ display: 'grid', gap: '16px' }}>
                <PresetCard
                  name="高精度模式"
                  description="每行独立识别，小框多但精确。适合需要精确标注的场景。"
                  onClick={() => handleApplyPreset('high_precision')}
                  settings={[
                    'paragraph: false (每行独立)',
                    'link_threshold: 0.15 (不合并)',
                    'zoom: 4 (高分辨率)',
                  ]}
                />

                <PresetCard
                  name="快速模式"
                  description="合并成大框，识别速度快。适合快速浏览。"
                  onClick={() => handleApplyPreset('fast')}
                  settings={[
                    'paragraph: true (段落模式)',
                    'link_threshold: 0.4 (强合并)',
                    'zoom: 2 (低分辨率)',
                  ]}
                />

                <PresetCard
                  name="表格模式"
                  description="中等合并，适合表格密集区域。"
                  onClick={() => handleApplyPreset('table')}
                  settings={[
                    'paragraph: true (段落模式)',
                    'link_threshold: 0.25 (适度合并)',
                    'tile_overlap: 0.3 (大重叠)',
                  ]}
                />
              </div>
            </div>
          )}

        </div>

        {/* 底部按钮 */}
        <div style={{
          padding: '16px 24px',
          borderTop: '1px solid #e5e7eb',
          display: 'flex',
          justifyContent: 'space-between',
        }}>
          <button
            onClick={() => {
              resetToDefault()
              alert('已恢复默认设置')
            }}
            style={{
              padding: '8px 16px',
              border: '1px solid #d1d5db',
              background: 'white',
              borderRadius: '4px',
              cursor: 'pointer',
              color: '#374151',
            }}
          >
            恢复默认
          </button>
          <div style={{ display: 'flex', gap: '12px' }}>
            <button
              onClick={onClose}
              style={{
                padding: '8px 16px',
                border: '1px solid #d1d5db',
                background: 'white',
                borderRadius: '4px',
                cursor: 'pointer',
                color: '#374151',
              }}
            >
              取消
            </button>
            <button
              onClick={handleSave}
              disabled={saving}
              style={{
                padding: '8px 16px',
                border: 'none',
                background: saving ? '#93c5fd' : '#3b82f6',
                borderRadius: '4px',
                cursor: saving ? 'not-allowed' : 'pointer',
                color: 'white',
                opacity: saving ? 0.7 : 1,
              }}
            >
              {saving ? '保存中...' : '保存设置'}
            </button>
          </div>
        </div>
      </div>
    </div>
  )
}

// 子组件：单个设置项
interface SettingItemProps {
  label: string
  value: any
  type: 'boolean' | 'number'
  min?: number
  max?: number
  step?: number
  onChange: (value: any) => void
  description?: string
  hint?: string
}

function SettingItem({ label, value, type, min, max, step, onChange, description, hint }: SettingItemProps) {
  return (
    <div style={{ marginBottom: '16px' }}>
      <label style={{ display: 'flex', alignItems: 'center', marginBottom: '8px', cursor: 'pointer' }}>
        {type === 'boolean' ? (
          <input
            type="checkbox"
            checked={value}
            onChange={(e) => onChange(e.target.checked)}
            style={{ marginRight: '8px', cursor: 'pointer' }}
          />
        ) : null}
        <strong style={{ fontSize: '14px' }}>{label}</strong>
      </label>

      {description && (
        <p style={{ margin: '4px 0 8px', color: '#6b7280', fontSize: '13px' }}>
          {description}
        </p>
      )}

      {hint && (
        <p style={{ margin: '4px 0 8px', color: '#dc2626', fontSize: '12px', fontWeight: 600 }}>
          {hint}
        </p>
      )}

      {type === 'number' && (
        <input
          type="number"
          value={value}
          min={min}
          max={max}
          step={step}
          onChange={(e) => onChange(parseFloat(e.target.value))}
          style={{
            padding: '6px 12px',
            border: '1px solid #d1d5db',
            borderRadius: '4px',
            fontSize: '14px',
            width: '200px',
          }}
        />
      )}
    </div>
  )
}

// 子组件：预设卡片
interface PresetCardProps {
  name: string
  description: string
  settings: string[]
  onClick: () => void
}

function PresetCard({ name, description, settings, onClick }: PresetCardProps) {
  return (
    <div
      onClick={onClick}
      style={{
        border: '1px solid #e5e7eb',
        borderRadius: '6px',
        padding: '16px',
        cursor: 'pointer',
        transition: 'all 0.2s',
      }}
      onMouseEnter={(e) => {
        e.currentTarget.style.borderColor = '#3b82f6'
        e.currentTarget.style.boxShadow = '0 2px 8px rgba(59, 130, 246, 0.1)'
      }}
      onMouseLeave={(e) => {
        e.currentTarget.style.borderColor = '#e5e7eb'
        e.currentTarget.style.boxShadow = 'none'
      }}
    >
      <h4 style={{ margin: '0 0 8px', fontSize: '16px', fontWeight: 600 }}>{name}</h4>
      <p style={{ margin: '0 0 12px', color: '#6b7280', fontSize: '13px' }}>{description}</p>
      <ul style={{ margin: 0, paddingLeft: '20px', fontSize: '12px', color: '#374151' }}>
        {settings.map((setting, idx) => (
          <li key={idx}>{setting}</li>
        ))}
      </ul>
    </div>
  )
}
