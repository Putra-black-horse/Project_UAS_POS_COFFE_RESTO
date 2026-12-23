from contextlib import contextmanager
from decimal import Decimal
from datetime import datetime, date
import pymysql
from pymysql.cursors import DictCursor
from .config import Config


def get_connection(include_db: bool = True):
    params = {
        'host': Config.DB_HOST,
        'port': Config.DB_PORT,
        'user': Config.DB_USER,
        'password': Config.DB_PASSWORD,
        'charset': 'utf8mb4',
        'cursorclass': DictCursor,
        'autocommit': False,
    }
    if include_db:
        params['database'] = Config.DB_NAME
    return pymysql.connect(**params)


@contextmanager
def db_transaction():
    """Menjalankan blok query dalam satu transaksi ACID (COMMIT / ROLLBACK)."""
    conn = get_connection(include_db=True)
    try:
        yield conn
        conn.commit()
    except Exception:
        conn.rollback()
        raise
    finally:
        conn.close()


def serialize_row(row: dict | None) -> dict | None:
    if row is None:
        return None
    out = {}
    for key, val in row.items():
        if isinstance(val, Decimal):
            out[key] = float(val)
        elif isinstance(val, (datetime, date)):
            out[key] = val.isoformat(timespec='seconds')
        else:
            out[key] = val
    return out


def serialize_rows(rows: list[dict]) -> list[dict]:
    return [serialize_row(r) for r in rows]
