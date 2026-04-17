"""
PaddleOCR v3 适配器
兼容 PaddleOCR 3.x API（参数名与 v2 完全不同）

v2 → v3 主要变化：
  - det_db_thresh       → text_det_thresh
  - det_db_box_thresh   → text_det_box_thresh
  - det_db_unclip_ratio → text_det_unclip_ratio
  - use_gpu=True/False  → device='gpu'/'cpu'
  - rec_batch_num       → text_recognition_batch_size
  - .ocr()              → .predict()（.ocr() 已废弃但仍可用）
  - 返回值格式完全不同，需要重新解析
"""

from typing import List, Tuple, Optional
import numpy as np

try:
    from paddleocr import PaddleOCR
    _PADDLE_AVAILABLE = True
except ImportError:
    _PADDLE_AVAILABLE = False
    PaddleOCR = None


def _map_lang(lang_input) -> str:
    """将多种语言输入格式映射为 PaddleOCR v3 支持的 lang 代码"""
    if isinstance(lang_input, list):
        langs = lang_input
    elif isinstance(lang_input, str):
        langs = [l.strip() for l in lang_input.split(',')]
    else:
        langs = ['ch']
    # PaddleOCR v3 'ch' = 中文简体 + 英文混合，是最常用的选项
    if 'ch_sim' in langs or 'ch' in langs:
        return 'ch'
    elif 'en' in langs:
        return 'en'
    return langs[0] if langs else 'ch'


class PaddleOCRAdapter:
    """
    PaddleOCR v3 适配器，提供与 easyocr.Reader 兼容的 readtext 接口。

    输入:  np.ndarray (H, W, 3) — RGB 图像
    输出:  List[Tuple[List[List[float]], str, float]]
           [(bbox, text, conf), ...]
           其中 bbox = [[x0,y0], [x1,y1], [x2,y2], [x3,y3]]
    """

    def __init__(
        self,
        lang='ch_sim',
        use_gpu: bool = False,
        det_db_thresh: float = 0.3,
        det_db_box_thresh: float = 0.5,
        det_db_unclip_ratio: float = 1.6,
        rec_batch_num: int = 6,
        rec_char_dict_path: Optional[str] = None,
        **kwargs   # 兼容旧版本的额外参数（忽略）
    ):
        if not _PADDLE_AVAILABLE:
            raise ImportError(
                "paddleocr 未安装，请运行: pip install paddlepaddle paddleocr\n"
                "或在前端设置中将 OCR 引擎切换为 easyocr。"
            )

        mapped_lang = _map_lang(lang)
        device = 'gpu' if use_gpu else 'cpu'
        print(f"[PaddleOCR] 初始化: lang={mapped_lang} (原: {lang}), device={device}")

        # PaddleOCR v3 正确的参数名
        init_kwargs = dict(
            lang=mapped_lang,
            device=device,
            text_det_thresh=det_db_thresh,
            text_det_box_thresh=det_db_box_thresh,
            text_det_unclip_ratio=det_db_unclip_ratio,
            text_recognition_batch_size=rec_batch_num,
            # 在 Windows CPU 上禁用 MKL-DNN，避免 pir::ArrayAttribute 兼容性错误
            enable_mkldnn=False,
        )
        # 只在非 None 时传入可选参数
        if rec_char_dict_path is not None:
            init_kwargs['text_recognition_model_dir'] = rec_char_dict_path

        try:
            self.ocr_engine = PaddleOCR(**init_kwargs)
            print(f"[PaddleOCR] 初始化成功: lang={mapped_lang}")
        except Exception as e:
            print(f"[PaddleOCR] 初始化失败: {e}")
            raise

    def readtext(
        self,
        img: np.ndarray,
        confidence_threshold: float = 0.1,
        **kwargs  # 兼容 easyocr 的额外参数（忽略）
    ) -> List[Tuple[List[List[float]], str, float]]:
        """
        PaddleOCR 的 readtext 兼容接口（与 EasyOCR .readtext() 签名兼容）。
        多余的 kwargs（如 paragraph, text_threshold 等 EasyOCR 参数）被安全忽略。

        返回格式：[(bbox, text, conf), ...]
          bbox = [[x0,y0], [x1,y1], [x2,y2], [x3,y3]]
        """
        try:
            # PaddleOCR v3 使用 predict()，.ocr() 已废弃但仍可用
            results = self.ocr_engine.predict(img)
        except Exception as e:
            print(f"[PaddleOCR] predict() 调用失败: {e}")
            return []

        if not results:
            return []

        ocr_results = []
        for page_result in results:
            if page_result is None:
                continue

            # PaddleOCR v3 predict() 返回 OCRResult（类字典对象），字段：
            # - page_result['rec_texts']   : List[str]     识别文本
            # - page_result['rec_scores']  : List[float]   置信度
            # - page_result['rec_polys']   : List[多边形]  框坐标，每个多边形 = [[x0,y0],[x1,y1],[x2,y2],[x3,y3]]
            try:
                rec_texts = page_result['rec_texts']
                rec_scores = page_result['rec_scores']
                rec_polys = page_result['rec_polys']

                for text, score, poly in zip(rec_texts, rec_scores, rec_polys):
                    if not isinstance(text, str) or not text.strip():
                        continue
                    score = float(score)
                    if score < confidence_threshold:
                        continue
                    # poly 是 np.array 或 list，取前 4 个点，转为 [[x,y], ...]
                    poly_list = poly.tolist() if hasattr(poly, 'tolist') else list(poly)
                    bbox = [[float(p[0]), float(p[1])] for p in poly_list[:4]]
                    ocr_results.append((bbox, text.strip(), round(score, 4)))

            except (KeyError, TypeError, IndexError) as e:
                print(f"[PaddleOCR] 解析结果失败: {e}, result type: {type(page_result)}")
                # 打印可用的键，帮助诊断
                if hasattr(page_result, 'keys'):
                    print(f"[PaddleOCR] 可用字段: {list(page_result.keys())}")

        return ocr_results
