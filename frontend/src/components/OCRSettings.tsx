import { useState, useEffect } from 'react';
import { fetchOCRConfig, updateOCRConfig } from '../api/ocr';

export default function OCRSettings() {
  const [engine, setEngine] = useState<'easyocr' | 'paddleocr'>('easyocr');
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);

  useEffect(() => {
    const loadConfig = async () => {
      try {
        setLoading(true);
        setError(null);
        const config = await fetchOCRConfig();
        setEngine(config.engine as 'easyocr' | 'paddleocr');
      } catch (e) {
        setError('加载配置失败，请检查后端是否运行（http://localhost:8080）');
      } finally {
        setLoading(false);
      }
    };
    loadConfig();
  }, []);

  const handleEngineChange = async (e: React.ChangeEvent<HTMLSelectElement>) => {
    const newEngine = e.target.value as 'easyocr' | 'paddleocr';
    const prevEngine = engine;
    setEngine(newEngine);
    setError(null);
    setSuccess(null);
    setSaving(true);
    try {
      await updateOCRConfig({ engine: newEngine });
      setSuccess(`✅ OCR 引擎已切换为 ${newEngine === 'easyocr' ? 'EasyOCR' : 'PaddleOCR'}`);
      setTimeout(() => setSuccess(null), 3000);
    } catch (e) {
      setError('保存失败：' + (e instanceof Error ? e.message : String(e)));
      setEngine(prevEngine); // 回滚
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="p-4 bg-white rounded-lg shadow-sm border">
      <h3 className="font-semibold text-gray-800 mb-2 flex items-center">
        <span className="mr-2">⚙️</span>
        OCR 引擎设置
      </h3>
      
      {error && (
        <div className="mb-3 p-2 bg-red-50 text-red-700 text-sm rounded border border-red-200">
          ❌ {error}
        </div>
      )}

      {success && (
        <div className="mb-3 p-2 bg-green-50 text-green-700 text-sm rounded border border-green-200">
          {success}
        </div>
      )}
      
      <div className="flex flex-col sm:flex-row gap-3 items-start">
        <label className="text-gray-600 font-medium whitespace-nowrap">
          当前引擎：
        </label>
        <select
          value={engine}
          onChange={handleEngineChange}
          disabled={loading || saving}
          className={`px-4 py-2 rounded border focus:ring-2 focus:ring-blue-500 focus:border-blue-500 transition ${(loading || saving) ? 'opacity-50 cursor-not-allowed' : ''}`}
        >
          <option value="easyocr">EasyOCR（兼容模式）</option>
          <option value="paddleocr">PaddleOCR（增强模式）</option>
        </select>
        {loading && <span className="text-gray-400 text-sm">加载中…</span>}
        {saving && <span className="text-blue-500 text-sm">保存中…</span>}
      </div>
      
      <p className="mt-3 text-sm text-gray-500">
        🔹 切换后立即生效，无需重启服务<br/>
        🔹 PaddleOCR 支持结构识别（标题栏/尺寸标注）和语义图谱，提升图纸理解能力
      </p>
    </div>
  );
}