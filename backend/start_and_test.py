# -*- coding: utf-8 -*-
import mock_server
import uvicorn

print("DRAWING_SETS_DB has keys:", list(mock_server.DRAWING_SETS_DB.keys()))
print("DRAWINGS_DB has keys:", list(mock_server.DRAWINGS_DB.keys()))
print("ENTITIES_DB has length:", len(mock_server.ENTITIES_DB))

uvicorn.run(mock_server.app, host="0.0.0.0", port=8080)
