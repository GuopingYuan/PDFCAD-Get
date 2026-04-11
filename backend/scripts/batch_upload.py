import requests
import json
import time
import os
from pathlib import Path

# 配置
PDF_SERVER_URL = 'http://localhost:8000'
API_BASE_URL = 'http://localhost:8080'
PDF_LIST = [
    '5-3 Williamson Tower Drawing(101-150)(37-37).pdf',
    '5-3 Williamson Tower Drawing(101-150)(38-38).pdf',
    '5-3 Williamson Tower Drawing(101-150)(39-39).pdf',
    '5-3 Williamson Tower Drawing(101-150)(40-40).pdf',
    '5-3 Williamson Tower Drawing(101-150)(41-41).pdf',
    '5-3 Williamson Tower Drawing(101-150)(42-42).pdf',
    '5-3 Williamson Tower Drawing(101-150)(43-43).pdf'
]

PROGRESS_FILE = Path('C:/PDF图纸/batch_progress.json')


def save_progress(current_idx, total, status, drawing_id=None, title=None):
    progress = {
        'current': current_idx + 1,
        'total': total,
        'status': status,
        'drawing_id': drawing_id,
        'title': title,
        'timestamp': time.strftime('%Y-%m-%d %H:%M:%S')
    }
    with open(PROGRESS_FILE, 'w', encoding='utf-8') as f:
        json.dump(progress, f, ensure_ascii=False, indent=2)
    print(f'[进度] {progress["current"]}/{progress["total"]} - {status}')


def main():
    print('[🚀 批量上传启动] 准备处理 7 份图纸...')
    
    for i, pdf_name in enumerate(PDF_LIST):
        pdf_url = f'{PDF_SERVER_URL}/{pdf_name}'
        upload_url = f'{API_BASE_URL}/api/drawings/upload?use_ocr=true'
        
        save_progress(i, len(PDF_LIST), f'正在下载: {pdf_name}')
        
        try:
            # 下载 PDF 到内存
            pdf_resp = requests.get(pdf_url, timeout=60)
            pdf_resp.raise_for_status()
            
            save_progress(i, len(PDF_LIST), f'正在上传: {pdf_name}')
            
            # 上传到 API
            files = {'file': (pdf_name, pdf_resp.content, 'application/pdf')}
            api_resp = requests.post(upload_url, files=files, timeout=300)
            
            if api_resp.status_code == 200:
                result = api_resp.json()
                title = result.get('meta', {}).get('drawing_name', 'N/A')
                save_progress(i, len(PDF_LIST), f'✅ 上传成功: {title}', result['id'], title)
                
                # 等待结构识别完成（最多 120 秒）
                for _ in range(120):
                    try:
                        struct_resp = requests.get(f'{API_BASE_URL}/api/drawings/{result["id"]}/structure', timeout=10)
                        if struct_resp.status_code == 200 and len(struct_resp.json()) > 0:
                            save_progress(i, len(PDF_LIST), f'✅ 结构识别完成: {len(struct_resp.json())} 块', result['id'], title)
                            break
                    except:
                        pass
                    time.sleep(1)
                
            else:
                error_msg = api_resp.text[:100]
                save_progress(i, len(PDF_LIST), f'❌ 上传失败: {api_resp.status_code} {error_msg}', None, pdf_name)
                
        except Exception as e:
            save_progress(i, len(PDF_LIST), f'❌ 处理异常: {e}', None, pdf_name)
        
        # 每份间隔 2 秒，避免服务过载
        time.sleep(2)
    
    # 完成
    save_progress(len(PDF_LIST), len(PDF_LIST), '🎉 全部完成！', None, '全部图纸')
    print('[✅ 批量上传结束] 报告已生成：C:\PDF图纸\batch_progress.json')

if __name__ == '__main__':
    main()