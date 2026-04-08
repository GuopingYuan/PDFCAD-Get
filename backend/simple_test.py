# -*- coding: utf-8 -*-
from mock_server import DRAWING_SETS_DB, DRAWINGS_DB, ENTITIES_DB

print("DRAWING_SETS_DB:")
for k, v in DRAWING_SETS_DB.items():
    print(f"  {k}: {v}")

print("\nDRAWINGS_DB:")
for k, v in DRAWINGS_DB.items():
    print(f"  {k}: {v}")

print(f"\nENTITIES_DB length: {len(ENTITIES_DB)}")
if ENTITIES_DB:
    print("First entity:")
    print(f"  {list(ENTITIES_DB.values())[0]}")
