import os
from pathlib import Path
from dotenv import load_dotenv

BASE_DIR = Path(__file__).resolve().parent.parent
load_dotenv(BASE_DIR / '.env')


class Config:
    FLASK_ENV = os.getenv('FLASK_ENV', 'development')
    PORT = int(os.getenv('PORT', '5000'))
    SECRET_KEY = os.getenv('SECRET_KEY', 'pos_kafe_dev_jwt_secret_key')
    CORS_ORIGINS = [
        origin.strip()
        for origin in os.getenv(
            'CORS_ORIGINS',
            'http://localhost:8080,http://127.0.0.1:8080,http://localhost:5173,http://127.0.0.1:5173,http://localhost:4173',
        ).split(',')
        if origin.strip()
    ]
    if os.getenv('VERCEL'):
        CORS_ORIGINS.append(r'^https://.*\.vercel\.app$')

    DB_HOST = os.getenv('DB_HOST', '127.0.0.1')
    DB_PORT = int(os.getenv('DB_PORT', '3307'))
    DB_USER = os.getenv('DB_USER', 'root')
    DB_PASSWORD = os.getenv('DB_PASSWORD', '')
    DB_NAME = os.getenv('DB_NAME', 'pos_kafe')
    DB_DRIVER = os.getenv('DB_DRIVER', 'mysql').strip().lower()
    DATABASE_URL = os.getenv('DATABASE_URL', '').strip()

    MIDTRANS_IS_PRODUCTION = os.getenv('MIDTRANS_IS_PRODUCTION', 'false').lower() == 'true'
    MIDTRANS_SERVER_KEY = os.getenv('MIDTRANS_SERVER_KEY', '').strip()
    MIDTRANS_CLIENT_KEY = os.getenv('MIDTRANS_CLIENT_KEY', '').strip()
    MIDTRANS_SNAP_API_URL = os.getenv(
        'MIDTRANS_SNAP_API_URL',
        'https://app.sandbox.midtrans.com/snap/v1/transactions',
    ).strip()
    MIDTRANS_SNAP_JS_URL = os.getenv(
        'MIDTRANS_SNAP_JS_URL',
        'https://app.sandbox.midtrans.com/snap/snap.js',
    ).strip()

    TURNSTILE_SECRET_KEY = os.getenv('TURNSTILE_SECRET_KEY', '').strip()

    @classmethod
    def has_live_midtrans_keys(cls) -> bool:
        return bool(
            cls.MIDTRANS_SERVER_KEY
            and cls.MIDTRANS_CLIENT_KEY
            and 'DEMO' not in cls.MIDTRANS_SERVER_KEY.upper()
            and 'YOUR_' not in cls.MIDTRANS_SERVER_KEY.upper()
        )
