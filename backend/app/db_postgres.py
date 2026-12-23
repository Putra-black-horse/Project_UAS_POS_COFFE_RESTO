from contextlib import contextmanager
from decimal import Decimal
from datetime import datetime, date
import re

import psycopg
from psycopg.rows import dict_row

from .config import Config


PRIMARY_KEYS = {
    "pelanggan": "id_pelanggan",
    "kasir": "id_kasir",
    "meja": "id_meja",
    "kategori_menu": "id_kategori",
    "stok_bahan": "id_bahan",
    "menu": "id_menu",
    "pesanan": "id_pesanan",
    "detail_pesanan": "id_detail",
    "pembayaran": "id_pembayaran",
    "resep": "id_resep",
    "login_audit_logs": "id",
}


def get_connection():
    if not Config.DATABASE_URL:
        raise RuntimeError("DATABASE_URL is required when DB_DRIVER=postgres")
    try:
        conninfo = psycopg.conninfo.conninfo_to_dict(Config.DATABASE_URL)
        print(
            "[DB] host=%r port=%r sslmode=%r user=%r"
            % (
                conninfo.get("host"),
                conninfo.get("port"),
                conninfo.get("sslmode"),
                conninfo.get("user"),
            )
        )
        return psycopg.connect(
            Config.DATABASE_URL,
            row_factory=dict_row,
            autocommit=False,
            connect_timeout=10,
        )
    except Exception as exc:
        print("[DB] connect exception:", repr(exc))
        print("[DB] cause:", repr(exc.__cause__))
        print("[DB] context:", repr(exc.__context__))
        raise


class PostgresCompatibilityCursor:
    def __init__(self, cursor):
        self._cursor = cursor
        self.lastrowid = None

    def execute(self, query, params=None):
        query = query.replace("`", '"')
        query = re.sub(r"\bDATE\(([^)]+)\)\s+BETWEEN\s+%s\s+AND\s+%s",
                       r"\1::date BETWEEN %s AND %s", query, flags=re.IGNORECASE)
        duplicate_match = re.search(
            r"\bON\s+DUPLICATE\s+KEY\s+UPDATE\b\s*(.*)$",
            query,
            flags=re.IGNORECASE | re.DOTALL,
        )
        if duplicate_match:
            prefix = query[:duplicate_match.start()].rstrip()
            assignments = duplicate_match.group(1).strip()
            assignments = re.sub(r"VALUES\(([a-zA-Z_][\w]*)\)",
                                 r"EXCLUDED.\1", assignments, flags=re.IGNORECASE)
            query = f"{prefix} ON CONFLICT (throttle_key) DO UPDATE SET {assignments}"
        query = re.sub(r"\bFOR UPDATE\b", "FOR UPDATE", query, flags=re.IGNORECASE)

        if re.search(r"\bINSERT\s+INTO\s+([a-zA-Z_][\w]*)", query, re.IGNORECASE):
            table_match = re.search(r"\bINSERT\s+INTO\s+([a-zA-Z_][\w]*)", query, re.IGNORECASE)
            table = table_match.group(1).lower()
            primary_key = PRIMARY_KEYS.get(table)
            if primary_key and re.search(r"\bON\s+DUPLICATE\s+KEY\s+UPDATE\b", query, re.IGNORECASE) is None:
                stripped = query.rstrip().rstrip(";")
                if not re.search(r"\bRETURNING\b", stripped, re.IGNORECASE):
                    query = f"{stripped} RETURNING {primary_key}"

        if params is None:
            result = self._cursor.execute(query)
        else:
            result = self._cursor.execute(query, params)

        if query.lstrip().upper().startswith("INSERT") and " RETURNING " in query.upper():
            inserted = self._cursor.fetchone()
            if inserted:
                self.lastrowid = next(iter(inserted.values()))
        return result

    def executemany(self, query, params_seq):
        return self._cursor.executemany(query.replace("`", '"'), params_seq)

    def fetchone(self):
        return self._cursor.fetchone()

    def fetchall(self):
        return self._cursor.fetchall()

    def __enter__(self):
        return self

    def __exit__(self, exc_type, exc_val, exc_tb):
        self._cursor.close()

    def __getattr__(self, name):
        return getattr(self._cursor, name)


class PostgresCompatibilityConnection:
    def __init__(self, connection):
        self._connection = connection

    def cursor(self):
        return PostgresCompatibilityCursor(self._connection.cursor())

    def commit(self):
        return self._connection.commit()

    def rollback(self):
        return self._connection.rollback()

    def close(self):
        return self._connection.close()


@contextmanager
def db_transaction_postgres():
    conn = PostgresCompatibilityConnection(get_connection())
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
            out[key] = val.isoformat(timespec="seconds")
        else:
            out[key] = val
    return out


def serialize_rows(rows: list[dict]) -> list[dict]:
    return [serialize_row(r) for r in rows]
