import { useState, useEffect } from 'react';
import { fetchOCRConfig, updateOCRConfig, OCRConfig } from '../api/ocr';

export default function OCRSettings() {
  const [engine, setEngine] = useState<'easyocr' | 'paddleocr'>('easyocr');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const loadConfig = async () => {
      try {
        setLoading(true);
        const config = await fetchOCRConfig();
        setEngine(config.engine);
      } catch (e) {
        setError('加载配置失败，请检查后端是否运行');
      } finally {
        setLoading(false);
      }
    };
    loadConfig();
  }, []);

  const handleEngineChange = async (e: React.ChangeEvent<HTMLSelectElement>) => {
    const newEngine = e.target.value as 'easyocr' | 'paddleocr';
    setEngine(newEngine);
    try {
      await updateOCRConfig({ engine: newEngine });
      // 成功提示（可集成 toast）
      console.log(`✅ OCR 引擎已切换为 ${newEngine}`);
    } catch (e) {
      setError('保存失败，请重试');
      setEngine(engine === 'easyocr' ? 'paddleocr' : 'easyocr'); // 回滚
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
      
      <div className="flex flex-col sm:flex-row gap-3 items-start">
        <label className="text-gray-600 font-medium whitespace-nowrap">
          当前引擎：
        </label>
        <select
          value={engine}
          onChange={handleEngineChange}
          disabled={loading}
          className={`px-4 py-2 rounded border focus:ring-2 focus:ring-blue-500 focus:border-blue-500 transition ${loading ? 'opacity-50 cursor-not-allowed' : ''}`}
        >
          <option value="easyocr">EasyOCR（兼容模式）</option>
          <option value="paddleocr">PaddleOCR（增强模式）</option>
        </select>
      </div>
      
      <p className="mt-3 text-sm text-gray-500">
        🔹 切换后立即生效，无需重启服务<br/>
        🔹 PaddleOCR 支持结构识别（标题栏/尺寸标注）和语义图谱，提升图纸理解能力
      </p>
    </div>
  );
}