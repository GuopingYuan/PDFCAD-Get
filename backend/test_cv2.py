import cv2
import numpy as np
from paddleocr import PaddleOCR

# 生成测试图
img = np.ones((100, 300, 3), dtype=np.uint8) * 255
cv2.putText(img, 'PDFCAD-Get v2.2', (10, 60), cv2.FONT_HERSHEY_SIMPLEX, 1, (0, 0, 0), 2)
cv2.imwrite('test_cv2.png', img)
print('[✅ 测试图生成] test_cv2.png')

# 初始化 PaddleOCR
ocr = PaddleOCR(use_gpu=False, lang='ch_sim,en', show_log=False)
print('[✅ PaddleOCR 初始化完成]')

# 识别
result = ocr.ocr('test_cv2.png', cls=False, det=True, rec=True)
if result and result[0]:
    for line in result[0]:
        if len(line) == 2:
            bbox, (text, conf) = line
            print(f'[✅ 识别成功] "{text}" (置信度: {conf:.3f})')
else:
    print('[❌ 识别失败] 无结果')