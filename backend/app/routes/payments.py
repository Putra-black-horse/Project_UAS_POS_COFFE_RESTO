from datetime import datetime
from flask import Blueprint, g, jsonify, request
from ..auth_utils import require_auth
from ..config import Config
from ..db import db_transaction, serialize_row, serialize_rows
from ..midtrans_service import (
    compute_midtrans_signature,
    create_snap_session,
    process_midtrans_notification,
)
from .pesanan import generate_kode_pesanan

payments_bp = Blueprint('payments', __name__, url_prefix='/api/payments')


@payments_bp.get('/config')
def payment_gateway_config():
    """Mengembalikan konfigurasi publik Midtrans Sandbox / Demo Simulator."""
    live = Config.has_live_midtrans_keys()
    return (
        jsonify(
            {
                'mode': 'midtrans_sandbox' if live else 'sandbox_demo',
                'is_live_sandbox_configured': live,
                'client_key': Config.MIDTRANS_CLIENT_KEY if live else 'SB-Mid-client-DEMO_SANDBOX',
                'snap_js_url': Config.MIDTRANS_SNAP_JS_URL,
                'snap_api_url': Config.MIDTRANS_SNAP_API_URL,
            }
        ),
        200,
    )


@payments_bp.post('/midtrans/create')
@require_auth
def create_midtrans_transaction():
    """
    Membuat pesanan berstatus 'draft' + pembayaran 'pending' lalu memanggil
    Midtrans Snap Sandbox API (atau Sandbox Demo fallback bila Server Key belum diisi).
    """
    data = request.get_json(silent=True) or {}
    tipe = str(data.get('tipe') or 'dine_in')
    id_meja = data.get('id_meja') if tipe == 'dine_in' else None
    id_pelanggan = data.get('id_pelanggan') or None
    catatan = (data.get('catatan') or '').strip() or None
    metode = str(data.get('metode') or 'qris')
    items = data.get('items', [])

    if tipe not in ('dine_in', 'takeaway'):
        return jsonify({'error': 'Tipe pesanan harus dine_in atau takeaway.'}), 400
    if tipe == 'dine_in' and not id_meja:
        return jsonify({'error': 'Pesanan Dine-In wajib memilih meja.'}), 400
    if metode not in ('qris', 'ewallet', 'debit', 'kredit'):
        return jsonify({'error': 'Metode digital harus qris, ewallet, debit, atau kredit.'}), 400
    if not items:
        return jsonify({'error': 'Keranjang pesanan tidak boleh kosong.'}), 400

    with db_transaction() as conn:
        with conn.cursor() as cur:
            resolved_items = []
            total = 0.0
            for it in items:
                id_menu = int(it.get('id_menu') or 0)
                qty = int(it.get('qty') or 0)
                item_note = (it.get('catatan') or '').strip()[:255] or None
                if id_menu <= 0 or qty <= 0:
                    return jsonify({'error': 'Setiap item harus memiliki menu dan qty valid.'}), 400

                cur.execute("SELECT * FROM menu WHERE id_menu = %s", (id_menu,))
                menu = cur.fetchone()
                if not menu:
                    return jsonify({'error': f'Menu #{id_menu} tidak ditemukan.'}), 404
                if menu.get('status') == 'habis':
                    return jsonify({'error': f"Menu '{menu['nama_menu']}' sedang habis."}), 400

                harga_satuan = float(menu['harga'])
                subtotal = round(harga_satuan * qty, 2)
                total += subtotal
                resolved_items.append(
                    {
                        'id_menu': id_menu,
                        'nama_menu': menu['nama_menu'],
                        'qty': qty,
                        'harga_satuan': harga_satuan,
                        'subtotal': subtotal,
                        'catatan': item_note,
                    }
                )

            customer_row = None
            if id_pelanggan:
                cur.execute("SELECT * FROM pelanggan WHERE id_pelanggan = %s", (id_pelanggan,))
                customer_row = cur.fetchone()

            now_str = datetime.now().strftime('%Y-%m-%d %H:%M:%S')
            kode_pesanan = generate_kode_pesanan(cur)

            snap = create_snap_session(
                kode_pesanan=kode_pesanan,
                total_amount=total,
                metode=metode,
                items=resolved_items,
                customer=customer_row,
            )

            cur.execute(
                """
                INSERT INTO pesanan
                  (kode_pesanan, id_pelanggan, id_kasir, id_meja, tanggal, tipe, status, total, catatan, stok_dipotong)
                VALUES (%s, %s, %s, %s, %s, %s, 'draft', %s, %s, 0)
                """,
                (
                    kode_pesanan,
                    id_pelanggan,
                    g.current_user['id_kasir'],
                    id_meja,
                    now_str,
                    tipe,
                    total,
                    catatan,
                ),
            )
            id_pesanan = cur.lastrowid

            for ri in resolved_items:
                cur.execute(
                    """
                    INSERT INTO detail_pesanan (id_pesanan, id_menu, qty, harga_satuan, subtotal, catatan)
                    VALUES (%s, %s, %s, %s, %s, %s)
                    """,
                    (
                        id_pesanan,
                        ri['id_menu'],
                        ri['qty'],
                        ri['harga_satuan'],
                        ri['subtotal'],
                        ri['catatan'],
                    ),
                )

            cur.execute(
                """
                INSERT INTO pembayaran
                  (id_pesanan, metode, external_id, snap_token, payment_url, jumlah_bayar, kembalian, status, waktu_bayar)
                VALUES (%s, %s, %s, %s, %s, %s, 0, 'pending', NULL)
                """,
                (
                    id_pesanan,
                    metode,
                    snap['external_id'],
                    snap['snap_token'],
                    snap['payment_url'],
                    total,
                ),
            )
            id_pembayaran = cur.lastrowid

            if tipe == 'dine_in' and id_meja:
                cur.execute("UPDATE meja SET status = 'terisi' WHERE id_meja = %s", (id_meja,))

            cur.execute("SELECT * FROM pesanan WHERE id_pesanan = %s", (id_pesanan,))
            order_row = serialize_row(cur.fetchone())
            cur.execute("SELECT * FROM detail_pesanan WHERE id_pesanan = %s", (id_pesanan,))
            detail_rows = serialize_rows(cur.fetchall())
            cur.execute("SELECT * FROM pembayaran WHERE id_pembayaran = %s", (id_pembayaran,))
            payment_row = serialize_row(cur.fetchone())

    return (
        jsonify(
            {
                'mode': snap['mode'],
                'pesanan': order_row,
                'details': detail_rows,
                'pembayaran': payment_row,
            }
        ),
        201,
    )


@payments_bp.post('/midtrans/webhook')
def midtrans_webhook():
    """Endpoint webhook resmi untuk notifikasi status asinkron dari server Midtrans."""
    payload = request.get_json(silent=True) or {}
    try:
        with db_transaction() as conn:
            result = process_midtrans_notification(conn, payload, bypass_signature=False)
        return jsonify({'ok': True, **result}), 200
    except PermissionError as exc:
        return jsonify({'error': str(exc)}), 403
    except LookupError as exc:
        return jsonify({'error': str(exc)}), 404
    except ValueError as exc:
        return jsonify({'error': str(exc)}), 400


@payments_bp.post('/midtrans/simulate')
@require_auth
def simulate_midtrans_payment():
    """
    Simulator webhook Sandbox/Demo dari UI kasir (memicu alur yang sama dengan
    webhook handler Midtrans termasuk signature SHA-512 & pemotongan stok ACID).
    """
    data = request.get_json(silent=True) or {}
    id_pembayaran = int(data.get('id_pembayaran') or 0)
    outcome = str(data.get('outcome') or '').strip().lower()
    if id_pembayaran <= 0 or outcome not in ('settlement', 'expire', 'deny'):
        return jsonify({'error': 'id_pembayaran dan outcome (settlement/expire/deny) wajib diisi.'}), 400

    with db_transaction() as conn:
        with conn.cursor() as cur:
            cur.execute(
                """
                SELECT p.kode_pesanan, p.total, b.external_id
                FROM pembayaran b
                JOIN pesanan p ON p.id_pesanan = b.id_pesanan
                WHERE b.id_pembayaran = %s
                """,
                (id_pembayaran,),
            )
            row = cur.fetchone()
            if not row:
                return jsonify({'error': 'Pembayaran tidak ditemukan.'}), 404

        gross_str = f"{float(row['total'] or 0):.2f}"
        status_code = '200' if outcome == 'settlement' else '202'
        sig = compute_midtrans_signature(
            row['kode_pesanan'],
            status_code,
            gross_str,
            Config.MIDTRANS_SERVER_KEY or 'demo-server-key',
        )
        payload = {
            'order_id': row['kode_pesanan'],
            'transaction_status': outcome,
            'status_code': status_code,
            'gross_amount': gross_str,
            'fraud_status': 'accept',
            'signature_key': sig,
            'transaction_id': row.get('external_id') or f"MDT-SIM-{row['kode_pesanan']}",
        }
        result = process_midtrans_notification(conn, payload, bypass_signature=True)
    return jsonify({'ok': True, **result}), 200
