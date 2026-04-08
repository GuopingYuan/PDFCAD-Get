"""
图像预处理模块（扫描 PDF 专用）

处理链路：
1. 分辨率标准化（300DPI）
2. 倾斜纠正
3. 噪点去除
4. 对比度增强
5. 图框检测
"""
import cv2
import numpy as np
from PIL import Image
from loguru import logger


class ImagePreprocessor:
    """
    扫描图纸图像预处理器
    
    核心模块，可独立使用。
    """

    def preprocess(self, image: Image.Image) -> Image.Image:
        """
        执行完整的图像预处理流程
        
        Args:
            image: PIL 图像对象（灰度或彩色）
            
        Returns:
            预处理后的 PIL 图像
        """
        # 转为 numpy 数组
        img = np.array(image)
        if len(img.shape) == 3:
            img = cv2.cvtColor(img, cv2.COLOR_RGB2GRAY)

        # 1. 去噪
        img = self._denoise(img)
        # 2. 纠偏
        img = self._deskew(img)
        # 3. 对比度增强
        img = self._enhance_contrast(img)

        return Image.fromarray(img)

    def _denoise(self, img: np.ndarray) -> np.ndarray:
        """去除扫描噪点：高斯滤波 + 形态学开运算"""
        # 高斯模糊去噪
        denoised = cv2.GaussianBlur(img, (3, 3), 0)
        # 二值化
        _, binary = cv2.threshold(denoised, 0, 255, cv2.THRESH_BINARY + cv2.THRESH_OTSU)
        # 形态学开运算去除小噪点
        kernel = np.ones((2, 2), np.uint8)
        opened = cv2.morphologyEx(binary, cv2.MORPH_OPEN, kernel)
        return opened

    def _deskew(self, img: np.ndarray) -> np.ndarray:
        """纠正倾斜：Hough 变换检测倾斜角"""
        try:
            # 边缘检测
            edges = cv2.Canny(img, 50, 150, apertureSize=3)
            # Hough 直线检测
            lines = cv2.HoughLines(edges, 1, np.pi / 180, 200)
            if lines is None:
                return img

            angles = []
            for line in lines[:20]:  # 只取前20条线
                rho, theta = line[0]
                angle = (theta - np.pi / 2) * 180 / np.pi
                if abs(angle) < 10:  # 只考虑小角度倾斜
                    angles.append(angle)

            if not angles:
                return img

            avg_angle = np.median(angles)
            if abs(avg_angle) < 0.5:  # 倾斜不明显，跳过
                return img

            # 仿射变换纠正
            h, w = img.shape
            center = (w // 2, h // 2)
            M = cv2.getRotationMatrix2D(center, avg_angle, 1.0)
            rotated = cv2.warpAffine(img, M, (w, h), flags=cv2.INTER_CUBIC,
                                      borderMode=cv2.BORDER_REPLICATE)
            logger.debug(f"纠偏角度: {avg_angle:.2f}°")
            return rotated

        except Exception as e:
            logger.warning(f"纠偏失败: {e}")
            return img

    def _enhance_contrast(self, img: np.ndarray) -> np.ndarray:
        """CLAHE 自适应直方图均衡增强对比度"""
        clahe = cv2.createCLAHE(clipLimit=2.0, tileGridSize=(8, 8))
        enhanced = clahe.apply(img)
        return enhanced
