from typing import List, Tuple, Optional
import numpy as np
from paddleocr import PaddleOCR


class PaddleOCRAdapter:
    """
    PaddleOCR 适配器，提供与 easyocr.Reader 兼容的 readtext 接口。
    输入: np.ndarray (H, W, 3) — RGB 图像
    输出: List[Tuple[List[List[float]], str, float]]
          即 [bbox, text, confidence]，其中 bbox = [[x0,y0], [x1,y1], [x2,y2], [x3,y3]]
    """

    def __init__(
        self,
        lang: str = 'ch_sim',
        use_gpu: bool = False,
        det_db_thresh: float = 0.3,
        det_db_box_thresh: float = 0.5,
        det_db_unclip_ratio: float = 1.6,
        det_east_score_thresh: float = 0.8,
        det_east_cover_thresh: float = 0.1,
        det_east_nms_thresh: float = 0.2,
        rec_algorithm: str = 'SVTR_LCNet',
        rec_char_dict_path: Optional[str] = None,
        rec_image_shape: str = '3, 48, 320',
        rec_batch_num: int = 6,
        use_dilation: bool = False,
        **kwargs
    ):
        # 支持多语言（如 ['ch_sim','en']）
        if isinstance(lang, list):
            lang = ','.join(lang)
        
        self.ocr = PaddleOCR(
            use_gpu=use_gpu,
            lang=lang,
            det_db_thresh=det_db_thresh,
            det_db_box_thresh=det_db_box_thresh,
            det_db_unclip_ratio=det_db_unclip_ratio,
            det_east_score_thresh=det_east_score_thresh,
            det_east_cover_thresh=det_east_cover_thresh,
            det_east_nms_thresh=det_east_nms_thresh,
            rec_algorithm=rec_algorithm,
            rec_char_dict_path=rec_char_dict_path,
            rec_image_shape=rec_image_shape,
            rec_batch_num=rec_batch_num,
            use_dilation=use_dilation,
            show_log=False,
            **kwargs
        )

    def readtext(
        self,
        img: np.ndarray,
        paragraph: bool = False,
        text_threshold: float = 0.5,
        low_text: float = 0.3,
        link_threshold: float = 0.8,
        confidence_threshold: float = 0.1,
        **kwargs
    ) -> List[Tuple[List[List[float]], str, float]]:
        """
        PaddleOCR 的 readtext 兼容接口。
        注意：PaddleOCR 默认返回 [det_result, rec_result]，我们合并为 [bbox, text, conf]。
        """
        # PaddleOCR 的 detect + recognize 流程
        result = self.ocr.ocr(img, cls=False, det=True, rec=True)
        
        if not result or not result[0]:
            return []
        
        # result[0] 是页面结果列表，每个元素是 [bbox, (text, conf)]
        # 格式：[[[x0,y0],[x1,y1],[x2,y2],[x3,y3]], ('文本', 0.987)]
        ocr_results = []
        for line in result[0]:
            if len(line) != 2:
                continue
            bbox, (text, conf) = line
            
            # 过滤低置信度
            if conf < confidence_threshold:
                continue
            
            # 过滤空文本
            if not isinstance(text, str) or not text.strip():
                continue
            
            ocr_results.append((bbox, text.strip(), round(conf, 4)))
        
        return ocr_results


# 全局适配器实例（可选，用于快速测试）
# _paddle_ocr = PaddleOCRAdapter(lang=['ch_sim','en'], use_gpu=False)
