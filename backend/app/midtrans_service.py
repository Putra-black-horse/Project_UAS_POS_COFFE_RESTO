import base64
import hashlib
from datetime import datetime
import requests
from .config import Config
from .db import serialize_row


ENABLED_PAYMENTS_MAP = {
    'qris': ['other_qris', 'gopay'],
    'ewallet': ['gopay', 'shopeepay', 'dana'],
    'debit': ['bca_va', 'bni_va', 'bri_va', 'permata_va'],
    'kredit': ['credit_card'],
}


def compute_midtrans_signature(
    order_id: str, status_code: str, gross_amount: str, server_key: str
) -> str:
    raw = f'{order_id}{status_code}{gross_amount}{server_key}'
    return hashlib.sha512(raw.encode('utf-8')).hexdigest()


def create_snap_session(
    kode_pesanan: str,
    total_amount: float,
    metode: str,
    items: list[dict],
    customer: dict | None,
) -> dict:
    """
    Membuat sesi Midtrans Snap Sandbox jika MIDTRANS_SERVER_KEY tersedia di .env,
    atau menghasilkan sesi Sandbox Demo lokal jika key belum diisi.
    """
    gross_int = int(round(total_amount))

    if Config.has_live_midtrans_keys():
        auth_raw = f'{Config.MIDTRANS_SERVER_KEY}:'.encode('utf-8')
        auth_b64 = base64.b64encode(auth_raw).decode('ascii')

        payload: dict = {
            'transaction_details': {
                'order_id': kode_pesanan,
                'gross_amount': gross_int,
            },
            'enabled_payments': ENABLED_PAYMENTS_MAP.get(metode, ['other_qris', 'gopay', 'bca_va']),
            'item_details': [
                {
                    'id': str(it['id_menu']),
                    'price': int(round(it['harga_satuan'])),
                    'quantity': int(it['qty']),
                    'name': str(it['nama_menu'])[:50],
                }
                for it in items
            ],
        }
        if customer:
            payload['customer_details'] = {
                'first_name': str(customer.get('nama', 'Pelanggan'))[:50],
                'email': customer.get('email') or 'tamu@kopisketsa.id',
                'phone': customer.get('no_telepon') or '081200000000',
            }

        resp = requests.post(
            Config.MIDTRANS_SNAP_API_URL,
            json=payload,
            headers={
                'Accept': 'application/json',
                'Content-Type': 'application/json',
                'Authorization': f'Basic {auth_b64}',
            },
            timeout=12,
        )
        if not resp.ok:
            raise RuntimeError(f'Midtrans Sandbox API error ({resp.status_code}): {resp.text}')

        data = resp.json()
        return {
            'mode': 'midtrans_sandbox',
            'snap_token': data.get('token'),
            'payment_url': data.get('redirect_url'),
            'external_id': f'MDT-SBX-{kode_pesanan}',
        }

    # Mode Sandbox Demo Simulator (jika Server Key Midtrans belum diisi)
    return {
        'mode': 'sandbox_demo',
        'snap_token': f'snap-demo-{kode_pesanan.lower()}',
        'payment_url': None,
        'external_id': f'MDT-DEMO-{kode_pesanan}',
    }


def apply_stock_deduction_for_order(cur, id_pesanan: int) -> list[dict]:
    """Mengurangi stok_bahan berdasarkan resep untuk setiap detail_pesanan pada pesanan."""
    cur.execute(
        "SELECT id_menu, qty FROM detail_pesanan WHERE id_pesanan = %s",
        (id_pesanan,),
    )
    order_items = cur.fetchall()

    delta_map: dict[int, float] = {}
    for item in order_items:
        cur.execute(
            "SELECT id_bahan, takaran FROM resep WHERE id_menu = %s",
            (item['id_menu'],),
        )
        for rec in cur.fetchall():
            used = float(rec['takaran'] or 0) * int(item['qty'])
            if used > 0:
                delta_map[rec['id_bahan']] = delta_map.get(rec['id_bahan'], 0.0) + used

    summary = []
    for id_bahan, used in delta_map.items():
        cur.execute(
            "SELECT id_bahan, nama_bahan, satuan, jumlah_stok FROM stok_bahan WHERE id_bahan = %s FOR UPDATE",
            (id_bahan,),
        )
        bahan = cur.fetchone()
        if not bahan:
            continue
        current_qty = float(bahan['jumlah_stok'] or 0)
        new_qty = round(max(0.0, current_qty - used), 2)
        cur.execute(
            "UPDATE stok_bahan SET jumlah_stok = %s WHERE id_bahan = %s",
            (new_qty, id_bahan),
        )
        summary.append(
            {
                'nama_bahan': bahan['nama_bahan'],
                'satuan': bahan['satuan'],
                'berkurang': round(used, 2),
                'sisa': new_qty,
            }
        )
    return summary


def restore_stock_for_order(cur, id_pesanan: int) -> None:
    """Mengembalikan stok_bahan bila pesanan yang sudah memotong stok dibatalkan."""
    cur.execute(
        "SELECT id_menu, qty FROM detail_pesanan WHERE id_pesanan = %s",
        (id_pesanan,),
    )
    for item in cur.fetchall():
        cur.execute(
            "SELECT id_bahan, takaran FROM resep WHERE id_menu = %s",
            (item['id_menu'],),
        )
        for rec in cur.fetchall():
            restored = float(rec['takaran'] or 0) * int(item['qty'])
            if restored > 0:
                cur.execute(
                    "UPDATE stok_bahan SET jumlah_stok = ROUND(jumlah_stok + %s, 2) WHERE id_bahan = %s",
                    (restored, rec['id_bahan']),
                )


def process_midtrans_notification(conn, payload: dict, bypass_signature: bool = False) -> dict:
    """
    Memproses webhook / simulasi notifikasi Midtrans secara ACID:
    - settlement / capture -> pembayaran lunas, pesanan proses, potong stok_bahan
    - deny / expire / cancel -> pembayaran gagal, pesanan batal, bebaskan meja
    """
    order_id = str(payload.get('order_id', '')).strip()
    transaction_status = str(payload.get('transaction_status', '')).strip().lower()
    status_code = str(payload.get('status_code', '200')).strip()
    gross_amount = str(payload.get('gross_amount', '0')).strip()
    fraud_status = str(payload.get('fraud_status', 'accept')).strip().lower()
    signature_key = str(payload.get('signature_key', '')).strip()
    transaction_id = payload.get('transaction_id')

    if not order_id or not transaction_status:
        raise ValueError('order_id dan transaction_status wajib diisi.')

    if not bypass_signature and Config.has_live_midtrans_keys():
        expected_sig = compute_midtrans_signature(
            order_id, status_code, gross_amount, Config.MIDTRANS_SERVER_KEY
        )
        if signature_key != expected_sig:
            raise PermissionError('Signature SHA-512 Midtrans tidak valid.')

    with conn.cursor() as cur:
        cur.execute(
            "SELECT * FROM pesanan WHERE kode_pesanan = %s FOR UPDATE",
            (order_id,),
        )
        order = cur.fetchone()
        if not order:
            raise LookupError(f'Pesanan {order_id} tidak ditemukan.')

        cur.execute(
            "SELECT * FROM pembayaran WHERE id_pesanan = %s ORDER BY id_pembayaran DESC LIMIT 1 FOR UPDATE",
            (order['id_pesanan'],),
        )
        payment = cur.fetchone()
        if not payment:
            raise LookupError(f'Catatan pembayaran untuk {order_id} tidak ditemukan.')

        deducted_stocks: list[dict] = []
        now_str = datetime.now().strftime('%Y-%m-%d %H:%M:%S')

        if transaction_status in ('settlement', 'capture') and fraud_status in ('accept', ''):
            if not order.get('stok_dipotong'):
                deducted_stocks = apply_stock_deduction_for_order(cur, order['id_pesanan'])
            cur.execute(
                """
                UPDATE pembayaran
                SET status = 'lunas',
                    waktu_bayar = %s,
                    external_id = COALESCE(%s, external_id)
                WHERE id_pembayaran = %s
                """,
                (now_str, transaction_id, payment['id_pembayaran']),
            )
            cur.execute(
                """
                UPDATE pesanan
                SET status = CASE WHEN status = 'draft' THEN 'proses' ELSE status END,
                    stok_dipotong = TRUE
                WHERE id_pesanan = %s
                """,
                (order['id_pesanan'],),
            )
        elif transaction_status in ('deny', 'expire', 'cancel', 'failure'):
            cur.execute(
                """
                UPDATE pembayaran
                SET status = 'gagal',
                    external_id = COALESCE(%s, external_id)
                WHERE id_pembayaran = %s
                """,
                (transaction_id, payment['id_pembayaran']),
            )
            cur.execute(
                "UPDATE pesanan SET status = 'batal' WHERE id_pesanan = %s",
                (order['id_pesanan'],),
            )
            if order.get('tipe') == 'dine_in' and order.get('id_meja'):
                cur.execute(
                    "UPDATE meja SET status = 'kosong' WHERE id_meja = %s",
                    (order['id_meja'],),
                )
        elif transaction_status == 'pending':
            cur.execute(
                "UPDATE pembayaran SET status = 'pending' WHERE id_pembayaran = %s",
                (payment['id_pembayaran'],),
            )

        cur.execute(
            "SELECT * FROM pembayaran WHERE id_pembayaran = %s",
            (payment['id_pembayaran'],),
        )
        updated_payment = serialize_row(cur.fetchone())

        cur.execute(
            "SELECT * FROM pesanan WHERE id_pesanan = %s",
            (order['id_pesanan'],),
        )
        updated_order = serialize_row(cur.fetchone())

    return {
        'pembayaran': updated_payment,
        'pesanan': updated_order,
        'deducted_stocks': deducted_stocks,
    }
