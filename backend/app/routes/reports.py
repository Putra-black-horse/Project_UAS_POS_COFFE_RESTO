import traceback

from flask import Blueprint, g, jsonify, request
from ..auth_utils import get_current_user_role, require_auth
from ..config import Config
from ..db import db_transaction, serialize_rows
from ..db_init import reset_demo_database

reports_bp = Blueprint('reports', __name__, url_prefix='/api')


@reports_bp.get('/health')
def health_check():
    try:
        with db_transaction() as conn:
            with conn.cursor() as cur:
                cur.execute("SELECT 1 AS ok")
        database_name = 'postgres' if Config.DB_DRIVER == 'postgres' else Config.DB_NAME
        database_port = 6543 if Config.DB_DRIVER == 'postgres' else Config.DB_PORT
        return jsonify({
            'status': 'ok',
            'database': database_name,
            'port': database_port,
        }), 200
    except Exception as exc:
        traceback.print_exc()
        return jsonify({'status': 'error', 'detail': str(exc)}), 500


@reports_bp.get('/bootstrap')
@require_auth
def bootstrap_state():
    """Mengambil snapshot penuh 10 tabel + log audit untuk sinkronisasi frontend."""
    is_admin = get_current_user_role(g.current_user['id_kasir']) == 'admin'
    with db_transaction() as conn:
        with conn.cursor() as cur:
            cur.execute("SELECT * FROM pelanggan ORDER BY id_pelanggan ASC")
            pelanggan = serialize_rows(cur.fetchall())

            if is_admin:
                cur.execute(
                    "SELECT id_kasir, nama, username, status, peran FROM kasir ORDER BY id_kasir ASC"
                )
            else:
                cur.execute(
                    "SELECT id_kasir, nama, username, status, peran FROM kasir WHERE id_kasir = %s",
                    (g.current_user['id_kasir'],),
                )
            kasir = serialize_rows(cur.fetchall())

            cur.execute("SELECT * FROM meja ORDER BY nomor_meja ASC")
            meja = serialize_rows(cur.fetchall())

            cur.execute("SELECT * FROM kategori_menu ORDER BY id_kategori ASC")
            kategori_menu = serialize_rows(cur.fetchall())

            cur.execute("SELECT * FROM stok_bahan ORDER BY id_bahan ASC")
            stok_bahan = serialize_rows(cur.fetchall())

            cur.execute("SELECT * FROM menu ORDER BY id_menu ASC")
            menu = serialize_rows(cur.fetchall())

            cur.execute("SELECT * FROM pesanan ORDER BY id_pesanan DESC")
            pesanan = serialize_rows(cur.fetchall())

            cur.execute("SELECT * FROM detail_pesanan ORDER BY id_detail ASC")
            detail_pesanan = serialize_rows(cur.fetchall())

            cur.execute("SELECT * FROM pembayaran ORDER BY id_pembayaran DESC")
            pembayaran = serialize_rows(cur.fetchall())

            cur.execute("SELECT * FROM resep ORDER BY id_resep ASC")
            resep = serialize_rows(cur.fetchall())

            if is_admin:
                cur.execute("SELECT * FROM login_audit_logs ORDER BY id DESC LIMIT 50")
                audit_logs = serialize_rows(cur.fetchall())
            else:
                audit_logs = []

    return (
        jsonify(
            {
                'pelanggan': pelanggan,
                'kasir': kasir,
                'meja': meja,
                'kategori_menu': kategori_menu,
                'stok_bahan': stok_bahan,
                'menu': menu,
                'pesanan': pesanan,
                'detail_pesanan': detail_pesanan,
                'pembayaran': pembayaran,
                'resep': resep,
                'audit_logs': audit_logs,
            }
        ),
        200,
    )


@reports_bp.post('/demo/reset')
@require_auth
def reset_demo():
    reset_demo_database()
    return jsonify({'ok': True, 'message': 'Database demo berhasil direset ke kondisi awal.'}), 200


@reports_bp.get('/reports/summary')
@require_auth
def sales_summary():
    start_date = request.args.get('start_date', '')
    end_date = request.args.get('end_date', '')

    with db_transaction() as conn:
        with conn.cursor() as cur:
            params: list = []
            date_filter = ''
            if start_date and end_date:
                date_filter = "AND DATE(p.tanggal) BETWEEN %s AND %s"
                params.extend([start_date, end_date])

            cur.execute(
                f"""
                SELECT
                  COUNT(DISTINCT p.id_pesanan) AS paid_orders,
                  COALESCE(SUM(CASE WHEN p.status = 'selesai' THEN 1 ELSE 0 END), 0) AS completed_orders,
                  COALESCE(SUM(p.total), 0) AS total_revenue,
                  COALESCE(SUM(CASE WHEN b.metode = 'tunai' THEN p.total ELSE 0 END), 0) AS cash_revenue,
                  COALESCE(SUM(CASE WHEN b.metode <> 'tunai' THEN p.total ELSE 0 END), 0) AS digital_revenue
                FROM pesanan p
                JOIN pembayaran b ON b.id_pesanan = p.id_pesanan
                WHERE p.status <> 'batal' AND b.status = 'lunas' {date_filter}
                """,
                params,
            )
            summary = cur.fetchone() or {}

            cur.execute(
                f"""
                SELECT
                  m.id_menu,
                  m.nama_menu,
                  SUM(d.qty) AS qty,
                  SUM(d.subtotal) AS omzet,
                  COALESCE((
                    SELECT SUM(r.takaran * sb.harga_beli)
                    FROM resep r
                    JOIN stok_bahan sb ON sb.id_bahan = r.id_bahan
                    WHERE r.id_menu = m.id_menu
                  ), 0) * SUM(d.qty) AS estimasi_hpp
                FROM detail_pesanan d
                JOIN pesanan p ON p.id_pesanan = d.id_pesanan
                JOIN pembayaran b ON b.id_pesanan = p.id_pesanan
                JOIN menu m ON m.id_menu = d.id_menu
                WHERE p.status <> 'batal' AND b.status = 'lunas' {date_filter}
                GROUP BY m.id_menu, m.nama_menu
                ORDER BY qty DESC
                """,
                params,
            )
            top_menu = serialize_rows(cur.fetchall())

    paid_count = int(summary.get('paid_orders') or 0)
    total_rev = float(summary.get('total_revenue') or 0)
    return (
        jsonify(
            {
                'paid_orders': paid_count,
                'completed_orders': int(summary.get('completed_orders') or 0),
                'total_revenue': total_rev,
                'average_order_value': round(total_rev / paid_count, 2) if paid_count else 0,
                'cash_revenue': float(summary.get('cash_revenue') or 0),
                'digital_revenue': float(summary.get('digital_revenue') or 0),
                'top_menu': top_menu,
            }
        ),
        200,
    )
