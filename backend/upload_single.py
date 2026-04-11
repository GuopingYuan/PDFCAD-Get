import requests
import sys
import os

# 支持中文路径
pdf_path = sys.argv[1] if len(sys.argv) > 1 else r'C:\PDF图纸\5-3ٶ»ͨļ(101-150)(37-37).pdf'
url = sys.argv[2] if len(sys.argv) > 2 else 'http://localhost:8080/api/drawings/upload?use_ocr=true'

print(f'[上传] 正在上传: {pdf_path}')

try:
    with open(pdf_path, 'rb') as f:
        files = {'file': (os.path.basename(pdf_path), f, 'application/pdf')}
        response = requests.post(url, files=files)
    
    if response.status_code == 200:
        result = response.json()
        print('[✅ 上传成功]')
        print(f'ID: {result.get("id", "N/A")}')
        print(f'标题: {result.get("meta", {}).get("drawing_name", "N/A")}')
        print(f'图号: {result.get("meta", {}).get("drawing_no", "N/A")}')
        print(f'页数: {result.get("total_pages", "N/A")}')
        print(f'OCR 模式: {"启用" if "use_ocr" in url else "文字层优先"}')
        
        # 保存 drawing_id 供后续调用
        with open('last_upload_id.txt', 'w', encoding='utf-8') as f:
            f.write(result['id'])
        
        # 等待 OCR 完成（轮询 structure 端点）
        import time
        print('\n[⏳ 等待 OCR 与结构识别完成...]')
        for i in range(60):  # 最多等待 60 秒
            try:
                struct_resp = requests.get(f'http://localhost:8080/api/drawings/{result["id"]}/structure')
                if struct_resp.status_code == 200 and len(struct_resp.json()) > 0:
                    print(f'[✅ 结构识别完成] 共 {len(struct_resp.json())} 个结构块')
                    # 获取图谱
                    graph_resp = requests.get(f'http://localhost:8080/api/drawings/{result["id"]}/graph')
                    if graph_resp.status_code == 200:
                        graph = graph_resp.json()
                        print(f'[✅ 图谱生成] 标题: {graph.get("title", "N/A")}')
                        print(f'比例: {graph.get("scale", "N/A")}')
                        print(f'视图: {graph.get("views", [])}')
                        print(f'尺寸: {graph.get("dimensions", [])}')
                    break
            except:
                pass
            time.sleep(1)
        
    else:
        print(f'[❌ 上传失败] HTTP {response.status_code}: {response.text[:200]}')
        
except Exception as e:
    print(f'[❌ 异常] {e}')