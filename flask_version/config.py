import os
import secrets


class Config:
    SECRET_KEY = os.environ.get("SECRET_KEY") or secrets.token_hex(32)
    BASE_DIR = os.path.abspath(os.path.dirname(__file__))
    INSTANCE_DIR = os.path.join(BASE_DIR, "instance")
    SQLITE_PATH = os.path.join(INSTANCE_DIR, "construction.db")
    DATABASE_URL = os.environ.get("DATABASE_URL", "")
    ADMIN_EMAIL = os.environ.get("ADMIN_EMAIL", "admin@buildcompare.local")
    ADMIN_PASSCODE = os.environ.get("ADMIN_PASSCODE", "")
    WTF_CSRF_ENABLED = True
