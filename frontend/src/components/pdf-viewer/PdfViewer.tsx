import React, { useState, useEffect, useRef, useCallback } from 'react';
import { Button, Spin, Typography, Slider, message } from 'antd';
import {
  ZoomInOutlined, ZoomOutOutlined, FullscreenOutlined,
  LeftOutlined, RightOutlined, RotateRightOutlined,
} from '@ant-design/icons';
import * as pdfjsLib from 'pdfjs-dist';

// 配置 PDF.js worker
pdfjsLib.GlobalWorkerOptions.workerSrc = new URL(
  'pdfjs-dist/build/pdf.worker.min.mjs',
  import.meta.url,
).toString();

const { Text } = Typography;

interface Annotation {
  id: string;
  pageNum: number;
  x: number;
  y: number;
  width: number;
  height: number;
  color: string;
  label?: string;
}

interface PdfViewerProps {
  url?: string;               // PDF 文件 URL
  file?: File;                // 或直接传 File 对象
  initialPage?: number;
  annotations?: Annotation[]; // 标注（冲突高亮区域）
  onPageChange?: (page: number, total: number) => void;
  height?: number | string;
}

/**
 * PDF 预览组件
 *
 * 功能：
 *   - 渲染 PDF 页面（基于 pdf.js）
 *   - 缩放、翻页、旋转
 *   - 高亮标注（用于显示冲突位置）
 *   - 适配 Electron 本地文件和 Web URL
 */
const PdfViewer: React.FC<PdfViewerProps> = ({
  url,
  file,
  initialPage = 1,
  annotations = [],
  onPageChange,
  height = 600,
}) => {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const containerRef = useRef<HTMLDivElement>(null);

  const [pdfDoc, setPdfDoc] = useState<pdfjsLib.PDFDocumentProxy | null>(null);
  const [currentPage, setCurrentPage] = useState(initialPage);
  const [totalPages, setTotalPages] = useState(0);
  const [scale, setScale] = useState(1.0);
  const [rotation, setRotation] = useState(0);
  const [loading, setLoading] = useState(false);
  const renderTaskRef = useRef<pdfjsLib.RenderTask | null>(null);

  // ==================== 加载 PDF ====================

  useEffect(() => {
    if (!url && !file) return;

    const loadPdf = async () => {
      setLoading(true);
      try {
        let source: string | ArrayBuffer;
        if (file) {
          source = await file.arrayBuffer();
        } else {
          source = url!;
        }

        const doc = await pdfjsLib.getDocument(source).promise;
        setPdfDoc(doc);
        setTotalPages(doc.numPages);
        setCurrentPage(initialPage);
      } catch (err) {
        message.error('PDF 加载失败');
        console.error(err);
      } finally {
        setLoading(false);
      }
    };

    loadPdf();

    return () => {
      // 取消正在进行的渲染
      renderTaskRef.current?.cancel();
    };
  }, [url, file]);

  // ==================== 渲染页面 ====================

  const renderPage = useCallback(async () => {
    if (!pdfDoc || !canvasRef.current) return;

    // 取消上一次渲染
    if (renderTaskRef.current) {
      renderTaskRef.current.cancel();
    }

    setLoading(true);
    try {
      const page = await pdfDoc.getPage(currentPage);
      const viewport = page.getViewport({ scale, rotation });

      const canvas = canvasRef.current;
      const ctx = canvas.getContext('2d')!;
      canvas.width = viewport.width;
      canvas.height = viewport.height;

      const renderTask = page.render({ canvasContext: ctx, viewport });
      renderTaskRef.current = renderTask;

      await renderTask.promise;

      // 绘制标注
      const pageAnnotations = annotations.filter(a => a.pageNum === currentPage);
      if (pageAnnotations.length > 0) {
        drawAnnotations(ctx, pageAnnotations, viewport);
      }

      onPageChange?.(currentPage, pdfDoc.numPages);
    } catch (err: any) {
      if (err?.name !== 'RenderingCancelledException') {
        console.error('Page render error:', err);
      }
    } finally {
      setLoading(false);
    }
  }, [pdfDoc, currentPage, scale, rotation, annotations, onPageChange]);

  useEffect(() => {
    renderPage();
  }, [renderPage]);

  // ==================== 绘制标注 ====================

  const drawAnnotations = (
    ctx: CanvasRenderingContext2D,
    pageAnnotations: Annotation[],
    viewport: pdfjsLib.PageViewport,
  ) => {
    pageAnnotations.forEach(ann => {
      // PDF 坐标系到 canvas 坐标系转换
      const [x1, y1, x2, y2] = viewport.convertToViewportRectangle([
        ann.x, ann.y, ann.x + ann.width, ann.y + ann.height,
      ]);
      const x = Math.min(x1, x2);
      const y = Math.min(y1, y2);
      const w = Math.abs(x2 - x1);
      const h = Math.abs(y2 - y1);

      ctx.save();
      ctx.strokeStyle = ann.color || '#ff4d4f';
      ctx.lineWidth = 2;
      ctx.setLineDash([4, 2]);
      ctx.strokeRect(x, y, w, h);

      // 填充半透明背景
      ctx.fillStyle = ann.color.replace(')', ', 0.15)').replace('rgb', 'rgba') || 'rgba(255,77,79,0.15)';
      ctx.fillRect(x, y, w, h);

      // 标签
      if (ann.label) {
        ctx.setLineDash([]);
        ctx.font = '11px Arial';
        ctx.fillStyle = ann.color || '#ff4d4f';
        ctx.fillText(ann.label, x, y - 4);
      }
      ctx.restore();
    });
  };

  // ==================== 控制函数 ====================

  const prevPage = () => setCurrentPage(p => Math.max(1, p - 1));
  const nextPage = () => setCurrentPage(p => Math.min(totalPages, p + 1));
  const zoomIn = () => setScale(s => Math.min(3, s + 0.2));
  const zoomOut = () => setScale(s => Math.max(0.3, s - 0.2));
  const rotate = () => setRotation(r => (r + 90) % 360);
  const fitWidth = () => {
    if (containerRef.current) {
      const containerWidth = containerRef.current.clientWidth - 32;
      // 简单估算，实际需要等页面加载后计算
      setScale(containerWidth / 595);
    }
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', height }}>
      {/* 工具栏 */}
      <div style={{
        display: 'flex', alignItems: 'center', gap: 8, padding: '8px 12px',
        background: '#fafafa', borderBottom: '1px solid #f0f0f0', flexShrink: 0,
      }}>
        <Button icon={<LeftOutlined />} size="small" onClick={prevPage}
                disabled={currentPage <= 1} />
        <Text style={{ fontSize: 13 }}>
          {currentPage} / {totalPages}
        </Text>
        <Button icon={<RightOutlined />} size="small" onClick={nextPage}
                disabled={currentPage >= totalPages} />
        <div style={{ width: 1, height: 20, background: '#e8e8e8', margin: '0 4px' }} />
        <Button icon={<ZoomOutOutlined />} size="small" onClick={zoomOut} />
        <Slider
          value={Math.round(scale * 100)}
          min={30}
          max={300}
          style={{ width: 100 }}
          tooltip={{ formatter: (v) => `${v}%` }}
          onChange={(v) => setScale(v / 100)}
        />
        <Button icon={<ZoomInOutlined />} size="small" onClick={zoomIn} />
        <Text style={{ fontSize: 12, color: '#666', minWidth: 40 }}>
          {Math.round(scale * 100)}%
        </Text>
        <div style={{ width: 1, height: 20, background: '#e8e8e8', margin: '0 4px' }} />
        <Button icon={<RotateRightOutlined />} size="small" onClick={rotate} />
        <Button icon={<FullscreenOutlined />} size="small" onClick={fitWidth}>
          适合宽度
        </Button>
      </div>

      {/* 画布区域 */}
      <div
        ref={containerRef}
        style={{
          flex: 1,
          overflow: 'auto',
          background: '#525659',
          display: 'flex',
          justifyContent: 'center',
          padding: 16,
          position: 'relative',
        }}
      >
        {loading && (
          <div style={{
            position: 'absolute', inset: 0, display: 'flex',
            alignItems: 'center', justifyContent: 'center',
            background: 'rgba(0,0,0,0.3)', zIndex: 10,
          }}>
            <Spin size="large" tip="加载中..." />
          </div>
        )}
        {!url && !file ? (
          <div style={{
            color: '#ccc', fontSize: 14, display: 'flex',
            alignItems: 'center', justifyContent: 'center',
          }}>
            暂无预览
          </div>
        ) : (
          <canvas
            ref={canvasRef}
            style={{
              boxShadow: '0 4px 20px rgba(0,0,0,0.4)',
              maxWidth: '100%',
            }}
          />
        )}
      </div>
    </div>
  );
};

export default PdfViewer;
