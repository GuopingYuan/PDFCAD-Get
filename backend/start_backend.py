import uvicorn
import mock_server

print("Starting mock server...")
print(f"DRAWING_SETS_DB: {list(mock_server.DRAWING_SETS_DB.keys())}")

uvicorn.run(mock_server.app, host="0.0.0.0", port=8081, log_level="info")
