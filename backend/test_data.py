# 测试 mock 数据是否正确初始化
import sys
sys.path.insert(0, r'D:\PDFCAD-Get\backend')

# 导入数据定义
exec(open(r'D:\PDFCAD-Get\backend\mock_server.py').read().split('@app')[0])

print("DRAWING_SETS_DB:")
print(DRAWING_SETS_DB)
print("\nDRAWINGS_DB:")
print(DRAWINGS_DB)
print(f"\nENTITIES_DB length: {len(ENTITIES_DB)}")
print(f"First few entities: {list(ENTITIES_DB.keys())[:5]}")
