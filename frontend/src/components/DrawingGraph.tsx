import { useState, useEffect } from 'react';
import { getDrawingGraph, DrawingGraph } from '../api/ocr';

interface Props {
  drawingId: string;
}

export default function DrawingGraph({ drawingId }: Props) {
  const [graph, setGraph] = useState<DrawingGraph | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const loadGraph = async () => {
      try {
        setLoading(true);
        const data = await getDrawingGraph(drawingId);
        setGraph(data);
      } catch (e) {
        setError('加载图谱失败，请检查图纸是否已 OCR');
      } finally {
        setLoading(false);
      }
    };
    if (drawingId) loadGraph();
  }, [drawingId]);

  if (!drawingId) return null;
  if (loading) return <div className="p-4 text-center">🔍 加载中...</div>;
  if (error) return <div className="p-4 text-red-600">❌ {error}</div>;
  if (!graph) return <div className="p-4 text-gray-500">未生成图谱</div>;

  return (
    <div className="p-4 bg-white rounded-lg shadow-sm border">
      <h3 className="font-semibold text-gray-800 mb-3 flex items-center">
        <span className="mr-2">🌐</span>
        图纸语义图谱
      </h3>
      
      <div className="space-y-3 text-sm">
        <div>
          <span className="font-medium text-gray-600">📄 标题：</span>
          <span className="ml-1 font-medium">{graph.title || 'N/A'}</span>
        </div>
        
        <div>
          <span className="font-medium text-gray-600">📏 比例：</span>
          <span className="ml-1 font-mono bg-gray-100 px-2 py-0.5 rounded">{graph.scale || 'N/A'}</span>
        </div>
        
        {graph.views?.length > 0 && (
          <div>
            <span className="font-medium text-gray-600">👁️ 视图：</span>
            <div className="mt-1 flex flex-wrap gap-1">
              {graph.views.map((v, i) => (
                <span key={i} className="px-2 py-1 bg-blue-100 text-blue-800 text-xs rounded">
                  {v}
                </span>
              ))}
            </div>
          </div>
        )}
        
        {graph.dimensions?.length > 0 && (
          <div>
            <span className="font-medium text-gray-600">📐 尺寸标注：</span>
            <div className="mt-1 flex flex-wrap gap-1">
              {graph.dimensions.map((d, i) => (
                <span key={i} className="px-2 py-1 bg-green-100 text-green-800 text-xs rounded">
                  {d}
                </span>
              ))}
            </div>
          </div>
        )}
        
        {graph.links?.length > 0 && (
          <div>
            <span className="font-medium text-gray-600">🔗 关联关系：</span>
            <div className="mt-1 text-xs text-gray-600">
              {graph.links.slice(0, 3).map((link, i) => (
                <div key={i} className="flex items-center">
                  <span className="text-gray-500">→</span>
                  <span className="ml-1">{link.from} → {link.to} ({link.type})</span>
                </div>
              ))}
              {graph.links.length > 3 && (
                <div className="mt-1 text-gray-500 text-xs">+ {graph.links.length - 3} 条关联</div>
              )}
            </div>
          </div>
        )}
      </div>
      
      <div className="mt-4 pt-4 border-t border-gray-100 text-xs text-gray-500">
        ✅ 基于 PaddleOCR 结构识别与规则引擎自动生成
      </div>
    </div>
  );
}