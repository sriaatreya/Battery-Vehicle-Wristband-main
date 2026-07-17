"""
Shared database client for Battery Vehicle ERP.
Kept in its own module to prevent circular imports between server.py and auth_utils.py.
"""
import os
from motor.motor_asyncio import AsyncIOMotorClient

_client = AsyncIOMotorClient(os.environ["MONGO_URL"])
db = _client[os.environ["DB_NAME"]]


def close():
    _client.close()
