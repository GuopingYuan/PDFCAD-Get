import { useState, useEffect } from 'react'
import { Card, Form, Input, Select, Button, message, Typography, Row, Col } from 'antd'
import { SaveOutlined } from '@ant-design/icons'
import { fetchOCRConfig } from '../../api/ocr'

const { Title } = Typography

export default function SettingsPage() {
  const [form] = Form.useForm()
  const [saving, setSaving] = useState(false)
  const [loading, setLoading] = useState(false)

  // 加载当前 OCR 配置
  useEffect(() => {
    setLoading(true)
    fetchOCRConfig()
      .then(config => {
        console.log('[Settings] fetched config:', config)
        form.setFieldsValue({
          ocrEngine: config.engine,
          confidenceThreshold: config.paddleocr?.confidence_threshold || 0.7,
        })
      })
      .catch(e => console.error('[Settings] fetchOCRConfig failed:', e))
      .finally(() => setLoading(false))
  }, [form])

  const handleSave = async () => {
    let values
    try {
      values = await form.validateFields()
    } catch {
      return
    }
    console.log('[Settings] handleSave called, values:', values)
    setSaving(true)
    try {
      // 构造完整配置，确保所有字段都传给后端
      const config = {
        engine: values.ocrEngine,
        easyocr: { paragraph: true },
        paddleocr: { confidence_threshold: values.confidenceThreshold ?? 0.7 },
      }
      console.log('[Settings] POST body:', JSON.stringify(config))
      const res = await fetch('/api/settings/ocr', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(config),
      })
      console.log('[Settings] POST response:', res.status, res.statusText)
      const data = await res.json().catch(() => ({}))
      console.log('[Settings] POST data:', data)
      if (!res.ok) {
        throw new Error(`${res.status}: ${JSON.stringify(data)}`)
      }
      message.success(`OCR 引擎已切换为 ${values.ocrEngine === 'easyocr' ? 'EasyOCR' : 'PaddleOCR'}（${data.message ?? '保存成功'}）`)
    } catch (e) {
      console.error('[Settings] save failed:', e)
      message.error('保存失败：' + (e instanceof Error ? e.message : String(e)))
    } finally {
      setSaving(false)
    }
  }

  return (
    <div style={{ maxWidth: 800 }}>
      <Title level={4}>系统设置</Title>

      <Card title="AI 服务配置" style={{ marginBottom: 24 }}>
        <Form form={form} layout="vertical" initialValues={{ aiServiceUrl: 'http://localhost:8001', ocrEngine: 'paddleocr', confidenceThreshold: 0.7 }}>
          <Row gutter={16}>
            <Col span={12}>
              <Form.Item name="aiServiceUrl" label="AI 服务地址">
                <Input placeholder="http://localhost:8001" />
              </Form.Item>
            </Col>
            <Col span={12}>
              <Form.Item name="ocrEngine" label="OCR 引擎">
                <Select options={[
                  { value: 'easyocr', label: '🔵 EasyOCR（兼容模式）' },
                  { value: 'paddleocr', label: '🟢 PaddleOCR（增强模式，推荐）' },
                ]} />
              </Form.Item>
            </Col>
          </Row>

          <Row gutter={16}>
            <Col span={12}>
              <Form.Item name="llmProvider" label="大模型提供商">
                <Select allowClear placeholder="不使用大模型辅助" options={[
                  { value: 'qwen', label: '通义千问-VL（阿里云）' },
                  { value: 'openai', label: 'GPT-4o（OpenAI）' },
                  { value: 'local', label: '本地私有化部署' },
                ]} />
              </Form.Item>
            </Col>
            <Col span={12}>
              <Form.Item name="llmApiKey" label="大模型 API Key">
                <Input.Password placeholder="sk-..." />
              </Form.Item>
            </Col>
          </Row>

          <Form.Item name="confidenceThreshold" label="置信度阈值（低于此值触发大模型辅助）">
            <Select options={[
              { value: 0.5, label: '0.5（宽松）' },
              { value: 0.7, label: '0.7（推荐）' },
              { value: 0.8, label: '0.8（严格）' },
              { value: 0.9, label: '0.9（极严格）' },
            ]} />
          </Form.Item>
        </Form>
      </Card>

      <Card title="存储配置" style={{ marginBottom: 24 }}>
        <Form layout="vertical" initialValues={{ storageType: 'local' }}>
          <Form.Item name="storageType" label="文件存储方式">
            <Select options={[
              { value: 'local', label: '本地存储' },
              { value: 'minio', label: 'MinIO 对象存储' },
              { value: 'oss', label: '阿里云 OSS' },
            ]} />
          </Form.Item>
          <Form.Item name="storagePath" label="本地存储路径">
            <Input placeholder="/data/pdfcad-get" />
          </Form.Item>
        </Form>
      </Card>

      <Card title="处理性能" style={{ marginBottom: 24 }}>
        <Form layout="vertical" initialValues={{ concurrency: 4, dpi: 300 }}>
          <Row gutter={16}>
            <Col span={12}>
              <Form.Item name="concurrency" label="并发处理页数">
                <Select options={[1, 2, 4, 8].map(n => ({ value: n, label: `${n} 页并发` }))} />
              </Form.Item>
            </Col>
            <Col span={12}>
              <Form.Item name="dpi" label="扫描件渲染 DPI">
                <Select options={[
                  { value: 200, label: '200 DPI（快速）' },
                  { value: 300, label: '300 DPI（推荐）' },
                  { value: 400, label: '400 DPI（高质量）' },
                ]} />
              </Form.Item>
            </Col>
          </Row>
        </Form>
      </Card>

      <Button type="primary" icon={<SaveOutlined />} onClick={handleSave} size="large" loading={saving}>
        保存设置
      </Button>
    </div>
  )
}
