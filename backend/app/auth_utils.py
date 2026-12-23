from datetime import datetime, timedelta, timezone
from functools import wraps
import random
import bcrypt
import jwt
import requests
from flask import g, jsonify, request
from .config import Config
from .db import db_transaction


def verify_password(plain: str, hashed: str) -> bool:
    if hashed.startswith('$2'):
        try:
            return bcrypt.checkpw(plain.encode('utf-8'), hashed.encode('utf-8'))
        except ValueError:
            return False
    return plain == hashed


def create_access_token(kasir_row: dict) -> str:
    now = datetime.now(timezone.utc)
    payload = {
        'sub': str(kasir_row['id_kasir']),
        'username': kasir_row['username'],
        'nama': kasir_row['nama'],
        'peran': kasir_row.get('peran') or 'kasir',
        'iat': int(now.timestamp()),
        'exp': int((now + timedelta(hours=12)).timestamp()),
    }
    return jwt.encode(payload, Config.SECRET_KEY, algorithm='HS256')


def create_captcha_challenge() -> dict:
    a = random.randint(2, 9)
    b = random.randint(1, 8)
    now = datetime.now(timezone.utc)
    token = jwt.encode(
        {
            'type': 'captcha_math',
            'ans': a + b,
            'exp': int((now + timedelta(minutes=10)).timestamp()),
        },
        Config.SECRET_KEY,
        algorithm='HS256',
    )
    return {'a': a, 'b': b, 'challenge_token': token}


def verify_captcha_payload(captcha_token: str | None, captcha_answer: str | int | None) -> bool:
    # Mode 1: Cloudflare Turnstile / external CAPTCHA jika TURNSTILE_SECRET_KEY disetel
    if Config.TURNSTILE_SECRET_KEY and captcha_token:
        try:
            resp = requests.post(
                'https://challenges.cloudflare.com/turnstile/v0/siteverify',
                data={
                    'secret': Config.TURNSTILE_SECRET_KEY,
                    'response': captcha_token,
                    'remoteip': request.remote_addr or '',
                },
                timeout=5,
            )
            if resp.ok and resp.json().get('success') is True:
                return True
        except requests.RequestException:
            return False

    # Mode 2: Verifikasi server-side tantangan aritmatika bertanda tangan JWT
    if not captcha_token or captcha_answer is None:
        return False
    try:
        decoded = jwt.decode(captcha_token, Config.SECRET_KEY, algorithms=['HS256'])
        if decoded.get('type') != 'captcha_math':
            return False
        expected = int(decoded.get('ans'))
        provided = int(str(captcha_answer).strip())
        return expected == provided
    except (jwt.PyJWTError, ValueError, TypeError):
        return False


def require_auth(fn):
    @wraps(fn)
    def wrapper(*args, **kwargs):
        auth_header = request.headers.get('Authorization', '')
        if not auth_header.startswith('Bearer '):
            return jsonify({'error': 'Token autentikasi diperlukan.'}), 401
        token = auth_header.split(' ', 1)[1].strip()
        try:
            payload = jwt.decode(token, Config.SECRET_KEY, algorithms=['HS256'])
        except jwt.ExpiredSignatureError:
            return jsonify({'error': 'Sesi login telah berakhir. Silakan masuk kembali.'}), 401
        except jwt.PyJWTError:
            return jsonify({'error': 'Token autentikasi tidak valid.'}), 401

        g.current_user = {
            'id_kasir': int(payload['sub']),
            'username': payload['username'],
            'nama': payload['nama'],
            'peran': payload.get('peran', 'kasir'),
        }
        return fn(*args, **kwargs)

    return wrapper


def get_current_user_role(id_kasir: int) -> str | None:
    with db_transaction() as conn:
        with conn.cursor() as cur:
            cur.execute(
                "SELECT peran, status FROM kasir WHERE id_kasir = %s",
                (id_kasir,),
            )
            user = cur.fetchone()
    if not user or user.get('status') != 'aktif':
        return None
    return user.get('peran') or 'kasir'


def require_admin(fn):
    @wraps(fn)
    @require_auth
    def wrapper(*args, **kwargs):
        if get_current_user_role(g.current_user['id_kasir']) != 'admin':
            return jsonify({'error': 'Akses hanya tersedia untuk admin atau pemilik.'}), 403
        g.current_user['peran'] = 'admin'
        return fn(*args, **kwargs)

    return wrapper
