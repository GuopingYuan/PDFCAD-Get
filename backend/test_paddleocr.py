from PIL import Image, ImageDraw, ImageFont
import numpy as np
from paddleocr import PaddleOCR

# 生成测试图
img = Image.new('RGB', (200, 100), color='white')
draw = ImageDraw.Draw(img)
try:
    # 尝试加载系统字体
    font = ImageFont.truetype('arial.ttf', 32)
except:
    # 回退到默认字体
    font = ImageFont.load_default()
draw.text((20, 30), 'PDFCAD-Get v2.2', fill='black', font=font)

# 保存
img.save('test_ocr.png')
print('[✅ 测试图生成] test_ocr.png')

# 初始化 PaddleOCR
ocr = PaddleOCR(use_gpu=False, lang='ch_sim,en', show_log=False)
print('[✅ PaddleOCR 初始化完成]')

# 识别
result = ocr.ocr('test_ocr.png', cls=False, det=True, rec=True)
if result and result[0]:
    for line in result[0]:
        if len(line) == 2:
            bbox, (text, conf) = line
            print(f'[✅ 识别成功] "{text}" (置信度: {conf:.3f})')
else:
    print('[❌ 识别失败] 无结果')