from datetime import datetime, timedelta
from flask import Blueprint, g, jsonify, request
from ..auth_utils import (
    create_access_token,
    create_captcha_challenge,
    require_admin,
    require_auth,
    verify_captcha_payload,
    verify_password,
)
from ..db import db_transaction, serialize_rows

auth_bp = Blueprint('auth', __name__, url_prefix='/api/auth')

FIVE_MINUTES = timedelta(minutes=5)
FIFTEEN_MINUTES = timedelta(minutes=15)


def _client_ip() -> str:
    forwarded = request.headers.get('X-Forwarded-For', '').split(',')[0].strip()
    return forwarded or request.remote_addr or '127.0.0.1'


def _throttle_key(ip: str, username: str) -> str:
    return f'{ip}:{username.strip().lower()}'


def _append_audit_log(cur, username: str, ip: str, user_agent: str, status: str, catatan: str):
    cur.execute(
        """
        INSERT INTO login_audit_logs (timestamp, username, ip_address, user_agent, status, catatan)
        VALUES (%s, %s, %s, %s, %s, %s)
        """,
        (
            datetime.now().strftime('%Y-%m-%d %H:%M:%S'),
            username or '(kosong)',
            ip[:64],
            user_agent[:250],
            status,
            catatan[:250],
        ),
    )


@auth_bp.get('/captcha')
def get_captcha():
    return jsonify(create_captcha_challenge()), 200


@auth_bp.get('/throttle-status')
def get_throttle_status():
    username = request.args.get('username', '').strip()
    ip = _client_ip()
    key = _throttle_key(ip, username)
    now = datetime.now()

    with db_transaction() as conn:
        with conn.cursor() as cur:
            cur.execute("SELECT * FROM login_rate_limits WHERE throttle_key = %s", (key,))
            row = cur.fetchone()
            if not row:
                return jsonify({'failed_attempts': 0, 'require_captcha': False, 'locked_until': None}), 200

            locked_until = row.get('locked_until')
            if locked_until and now < locked_until:
                return (
                    jsonify(
                        {
                            'failed_attempts': row['failed_attempts'],
                            'require_captcha': False,
                            'locked_until': locked_until.isoformat(timespec='seconds'),
                        }
                    ),
                    200,
                )

            last_failed = row.get('last_failed_at')
            if locked_until and now >= locked_until:
                cur.execute("DELETE FROM login_rate_limits WHERE throttle_key = %s", (key,))
                return jsonify({'failed_attempts': 0, 'require_captcha': False, 'locked_until': None}), 200

            if last_failed and (now - last_failed) > FIVE_MINUTES:
                cur.execute("DELETE FROM login_rate_limits WHERE throttle_key = %s", (key,))
                return jsonify({'failed_attempts': 0, 'require_captcha': False, 'locked_until': None}), 200

            fails = int(row.get('failed_attempts') or 0)
            return jsonify({'failed_attempts': fails, 'require_captcha': fails >= 3, 'locked_until': None}), 200


@auth_bp.post('/reset-throttle')
def reset_throttle():
    data = request.get_json(silent=True) or {}
    username = str(data.get('username', '')).strip()
    ip = _client_ip()
    with db_transaction() as conn:
        with conn.cursor() as cur:
            if username:
                cur.execute(
                    "DELETE FROM login_rate_limits WHERE throttle_key = %s",
                    (_throttle_key(ip, username),),
                )
            else:
                cur.execute("DELETE FROM login_rate_limits WHERE throttle_key LIKE %s", (f'{ip}:%',))
    return jsonify({'ok': True}), 200


@auth_bp.post('/login')
def login():
    data = request.get_json(silent=True) or {}
    username = str(data.get('username', '')).strip()
    password = str(data.get('password', ''))
    captcha_token = data.get('captcha_token')
    captcha_answer = data.get('captcha_answer')

    ip = _client_ip()
    user_agent = request.headers.get('User-Agent', 'Unknown')
    key = _throttle_key(ip, username)
    now = datetime.now()

    with db_transaction() as conn:
        with conn.cursor() as cur:
            cur.execute("SELECT * FROM login_rate_limits WHERE throttle_key = %s FOR UPDATE", (key,))
            throttle_row = cur.fetchone()

            if throttle_row and throttle_row.get('locked_until'):
                locked_until = throttle_row['locked_until']
                if now < locked_until:
                    remaining_sec = int((locked_until - now).total_seconds())
                    _append_audit_log(
                        cur,
                        username,
                        ip,
                        user_agent,
                        'diblokir_429',
                        f'HTTP 429: Sisa waktu kunci {remaining_sec} detik',
                    )
                    conn.commit()
                    return (
                        jsonify(
                            {
                                'error': f'Terlalu banyak percobaan gagal (HTTP 429). Coba lagi dalam {remaining_sec} detik.',
                                'require_captcha': False,
                                'locked_until': locked_until.isoformat(timespec='seconds'),
                                'retry_after_seconds': remaining_sec,
                                'failed_attempts': throttle_row['failed_attempts'],
                            }
                        ),
                        429,
                    )
                else:
                    throttle_row = None
                    cur.execute("DELETE FROM login_rate_limits WHERE throttle_key = %s", (key,))

            active_fails = 0
            if throttle_row:
                last_failed = throttle_row.get('last_failed_at')
                if last_failed and (now - last_failed) <= FIVE_MINUTES:
                    active_fails = int(throttle_row.get('failed_attempts') or 0)

            if active_fails >= 3:
                if not verify_captcha_payload(captcha_token, captcha_answer):
                    _append_audit_log(
                        cur,
                        username,
                        ip,
                        user_agent,
                        'captcha_gagal',
                        'HTTP 400: Verifikasi CAPTCHA wajib atau tidak valid',
                    )
                    conn.commit()
                    return (
                        jsonify(
                            {
                                'error': 'Verifikasi CAPTCHA wajib diselesaikan sebelum masuk.',
                                'require_captcha': True,
                                'locked_until': None,
                                'failed_attempts': active_fails,
                            }
                        ),
                        400,
                    )

            cur.execute("SELECT username, status FROM kasir ORDER BY username")
            available_users = cur.fetchall() or []
            print("[AUTH] available users:", available_users)
            print("[AUTH] requested username:", repr(username))

            cur.execute("SELECT * FROM kasir WHERE username = %s", (username,))
            user = cur.fetchone()

            password_valid = bool(
                user
                and verify_password(password, user.get('password') or '')
            )
            print(
                "[AUTH] login diagnostic:",
                "user_found=%s" % bool(user),
                "status=%s" % (user.get('status') if user else None),
                "password_valid=%s" % password_valid,
            )

            is_valid_user = bool(
                user and user.get('status') == 'aktif' and password_valid
            )

            if not is_valid_user:
                next_fails = active_fails + 1
                locked_until_dt = (now + FIFTEEN_MINUTES) if next_fails >= 5 else None

                cur.execute(
                    """
                    INSERT INTO login_rate_limits (throttle_key, failed_attempts, last_failed_at, locked_until)
                    VALUES (%s, %s, %s, %s)
                    ON DUPLICATE KEY UPDATE
                      failed_attempts = VALUES(failed_attempts),
                      last_failed_at = VALUES(last_failed_at),
                      locked_until = VALUES(locked_until)
                    """,
                    (
                        key,
                        next_fails,
                        now.strftime('%Y-%m-%d %H:%M:%S'),
                        locked_until_dt.strftime('%Y-%m-%d %H:%M:%S') if locked_until_dt else None,
                    ),
                )

                audit_status = (
                    'akun_nonaktif'
                    if (user and user.get('status') != 'aktif')
                    else 'gagal_kredensial'
                )
                audit_note = (
                    'Percobaan ke-5 gagal, akses dikunci 15 menit (HTTP 429)'
                    if next_fails >= 5
                    else f'Percobaan gagal ke-{next_fails} dari 5'
                )
                _append_audit_log(cur, username, ip, user_agent, audit_status, audit_note)
                conn.commit()

                if locked_until_dt:
                    return (
                        jsonify(
                            {
                                'error': 'Batas 5 percobaan gagal terlampaui (HTTP 429). Akses login dikunci 15 menit.',
                                'require_captcha': False,
                                'locked_until': locked_until_dt.isoformat(timespec='seconds'),
                                'retry_after_seconds': 900,
                                'failed_attempts': next_fails,
                            }
                        ),
                        429,
                    )

                # Pesan error seragam (FR-1.5 Pencegahan User Enumeration)
                return (
                    jsonify(
                        {
                            'error': 'Username atau kata sandi tidak valid.',
                            'require_captcha': next_fails >= 3,
                            'locked_until': None,
                            'failed_attempts': next_fails,
                        }
                    ),
                    401,
                )

            # Login sukses: reset penghitung gagal
            cur.execute("DELETE FROM login_rate_limits WHERE throttle_key = %s", (key,))
            _append_audit_log(
                cur,
                user['username'],
                ip,
                user_agent,
                'berhasil',
                f"Login berhasil sebagai {user['nama']}",
            )

            token = create_access_token(user)
            safe_user = {
                'id_kasir': user['id_kasir'],
                'nama': user['nama'],
                'username': user['username'],
                'status': user['status'],
                'peran': user.get('peran') or 'kasir',
            }
            return jsonify({'access_token': token, 'user': safe_user}), 200


@auth_bp.get('/me')
@require_auth
def me():
    return jsonify({'user': g.current_user}), 200


@auth_bp.get('/audit-logs')
@require_admin
def list_audit_logs():
    with db_transaction() as conn:
        with conn.cursor() as cur:
            cur.execute("SELECT * FROM login_audit_logs ORDER BY id DESC LIMIT 50")
            rows = serialize_rows(cur.fetchall())
    return jsonify(rows), 200
