import mock_server
print("SETS:", len(mock_server.DRAWING_SETS_DB))
print("DRAWINGS:", len(mock_server.DRAWINGS_DB))
print("ENTITIES:", len(mock_server.ENTITIES_DB))
print("SETS keys:", list(mock_server.DRAWING_SETS_DB.keys()))
