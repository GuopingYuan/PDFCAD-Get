/**
 * UploadZone — PDF 上传区域
 * 支持点击选文件和拖拽上传
 */
import React, { useRef, useState } from 'react'

interface UploadZoneProps {
  uploading: boolean
  onUpload: (file: File, useOcr: boolean) => void
}

export const UploadZone: React.FC<UploadZoneProps> = ({ uploading, onUpload }) => {
  const inputRef = useRef<HTMLInputElement>(null)
  const [dragOver, setDragOver] = useState(false)
  const [useOcr, setUseOcr] = useState(false)

  const handleFile = (file: File | null | undefined) => {
    if (!file) return
    if (!file.name.toLowerCase().endsWith('.pdf')) {
      alert('请选择 PDF 文件')
      return
    }
    onUpload(file, useOcr)
  }

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault()
    setDragOver(false)
    handleFile(e.dataTransfer.files[0])
  }

  return (
    <div
      onClick={() => !uploading && inputRef.current?.click()}
      onDragOver={(e) => { e.preventDefault(); setDragOver(true) }}
      onDragLeave={() => setDragOver(false)}
      onDrop={handleDrop}
      style={{
        border: `2px dashed ${dragOver ? '#1677ff' : '#d9d9d9'}`,
        borderRadius: 8,
        padding: '24px 16px',
        textAlign: 'center',
        cursor: uploading ? 'not-allowed' : 'pointer',
        background: dragOver ? '#e6f4ff' : '#fafafa',
        transition: 'all 0.2s',
        userSelect: 'none',
      }}
    >
      <div style={{ fontSize: 32, marginBottom: 8 }}>📄</div>
      {uploading ? (
        <div style={{ color: '#1677ff', fontSize: 14 }}>上传并解析中…</div>
      ) : (
        <>
          <div style={{ fontSize: 14, color: '#333', marginBottom: 8 }}>
            点击或拖拽上传 PDF 图纸
          </div>
          <label style={{ display: 'flex', alignItems: 'center', gap: 6, fontSize: 13, color: '#666', cursor: 'pointer' }}>
            <input
              type="checkbox"
              checked={useOcr}
              onChange={(e) => setUseOcr(e.target.checked)}
              disabled={uploading}
              style={{ cursor: 'pointer' }}
            />
            <span>使用 OCR 识别（适用于扫描件）</span>
          </label>
          <div style={{ fontSize: 12, color: '#999', marginTop: 4 }}>
            系统将自动提取图名、图号等属性
          </div>
        </>
      )}
      <input
        ref={inputRef}
        type="file"
        accept=".pdf"
        style={{ display: 'none' }}
        onChange={(e) => handleFile(e.target.files?.[0])}
      />
    </div>
  )
}
