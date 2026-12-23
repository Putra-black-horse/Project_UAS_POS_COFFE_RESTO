from datetime import datetime
from flask import Blueprint, g, jsonify, request
from ..auth_utils import require_auth
from ..db import db_transaction, serialize_row, serialize_rows
from ..midtrans_service import apply_stock_deduction_for_order, restore_stock_for_order

pesanan_bp = Blueprint('pesanan', __name__, url_prefix='/api/pesanan')


def generate_kode_pesanan(cur) -> str:
    prefix = f"ORD-{datetime.now().strftime('%Y%m%d')}-"
    cur.execute(
        "SELECT kode_pesanan FROM pesanan WHERE kode_pesanan LIKE %s ORDER BY id_pesanan DESC",
        (f'{prefix}%',),
    )
    max_seq = 0
    for row in cur.fetchall():
        code = row['kode_pesanan']
        try:
            seq = int(code.replace(prefix, ''))
            if seq > max_seq:
                max_seq = seq
        except ValueError:
            continue
    return f'{prefix}{max_seq + 1:03d}'


@pesanan_bp.get('')
@require_auth
def list_pesanan():
    with db_transaction() as conn:
        with conn.cursor() as cur:
            cur.execute("SELECT * FROM pesanan ORDER BY id_pesanan DESC")
            orders = serialize_rows(cur.fetchall())
            cur.execute("SELECT * FROM detail_pesanan ORDER BY id_detail ASC")
            details = serialize_rows(cur.fetchall())
            cur.execute("SELECT * FROM pembayaran ORDER BY id_pembayaran DESC")
            payments = serialize_rows(cur.fetchall())
    return jsonify({'pesanan': orders, 'detail_pesanan': details, 'pembayaran': payments}), 200


@pesanan_bp.post('/cash')
@require_auth
def create_cash_order():
    """
    Membuat pesanan baru dengan pembayaran lunas dalam satu transaksi ACID:
    1. Validasi item & total harga aktual dari tabel menu
    2. Simpan pesanan (status='proses', stok_dipotong=True) & detail_pesanan
    3. Simpan pembayaran dengan metode yang dipilih (status='lunas')
    4. Jika dine_in, ubah status meja -> 'terisi'
    5. Kurangi stok_bahan sesuai resep
    """
    data = request.get_json(silent=True) or {}
    tipe = str(data.get('tipe') or 'dine_in')
    id_meja = data.get('id_meja') if tipe == 'dine_in' else None
    id_pelanggan = data.get('id_pelanggan') or None
    catatan = (data.get('catatan') or '').strip() or None
    items = data.get('items', [])
    jumlah_bayar = float(data.get('jumlah_bayar') or 0)
    metode = str(data.get('metode') or 'tunai').strip().lower()
    allowed_methods = ('tunai', 'qris', 'ewallet', 'debit', 'kredit')
    if metode not in allowed_methods:
        return jsonify({'error': 'Metode pembayaran tidak valid.'}), 400

    if tipe not in ('dine_in', 'takeaway'):
        return jsonify({'error': 'Tipe pesanan harus dine_in atau takeaway.'}), 400
    if tipe == 'dine_in' and not id_meja:
        return jsonify({'error': 'Pesanan Dine-In wajib memilih meja.'}), 400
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
                        'qty': qty,
                        'harga_satuan': harga_satuan,
                        'subtotal': subtotal,
                        'catatan': item_note,
                    }
                )

            if metode == 'tunai' and jumlah_bayar < total:
                return (
                    jsonify(
                        {
                            'error': f'Jumlah bayar ({jumlah_bayar:,.0f}) kurang dari total tagihan ({total:,.0f}).'
                        }
                    ),
                    400,
                )

            if metode == 'tunai':
                kembalian = round(jumlah_bayar - total, 2)
            else:
                jumlah_bayar = total
                kembalian = 0.0
            now_str = datetime.now().strftime('%Y-%m-%d %H:%M:%S')
            kode_pesanan = generate_kode_pesanan(cur)

            stok_dipotong = True
            cur.execute(
                """
                INSERT INTO pesanan
                  (kode_pesanan, id_pelanggan, id_kasir, id_meja, tanggal, tipe, status, total, catatan, stok_dipotong)
                VALUES (%s, %s, %s, %s, %s, %s, 'proses', %s, %s, %s)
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
                    stok_dipotong,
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
                VALUES (%s, %s, NULL, NULL, NULL, %s, %s, 'lunas', %s)
                """,
                (id_pesanan, metode, jumlah_bayar, kembalian, now_str),
            )
            id_pembayaran = cur.lastrowid

            if tipe == 'dine_in' and id_meja:
                cur.execute("UPDATE meja SET status = 'terisi' WHERE id_meja = %s", (id_meja,))

            deducted_stocks = apply_stock_deduction_for_order(cur, id_pesanan)

            cur.execute("SELECT * FROM pesanan WHERE id_pesanan = %s", (id_pesanan,))
            order_row = serialize_row(cur.fetchone())
            cur.execute("SELECT * FROM detail_pesanan WHERE id_pesanan = %s", (id_pesanan,))
            detail_rows = serialize_rows(cur.fetchall())
            cur.execute("SELECT * FROM pembayaran WHERE id_pembayaran = %s", (id_pembayaran,))
            payment_row = serialize_row(cur.fetchone())

    return (
        jsonify(
            {
                'pesanan': order_row,
                'details': detail_rows,
                'pembayaran': payment_row,
                'deducted_stocks': deducted_stocks,
            }
        ),
        201,
    )


@pesanan_bp.patch('/<int:id_pesanan>/status')
@require_auth
def update_pesanan_status(id_pesanan: int):
    data = request.get_json(silent=True) or {}
    next_status = str(data.get('status', '')).strip()
    if next_status not in ('draft', 'proses', 'selesai', 'batal'):
        return jsonify({'error': 'Status pesanan tidak valid.'}), 400

    with db_transaction() as conn:
        with conn.cursor() as cur:
            cur.execute("SELECT * FROM pesanan WHERE id_pesanan = %s FOR UPDATE", (id_pesanan,))
            order = cur.fetchone()
            if not order:
                return jsonify({'error': 'Pesanan tidak ditemukan.'}), 404

            next_stok_dipotong = bool(order.get('stok_dipotong'))
            if next_status == 'batal' and next_stok_dipotong:
                restore_stock_for_order(cur, id_pesanan)
                next_stok_dipotong = False

            cur.execute(
                "UPDATE pesanan SET status = %s, stok_dipotong = %s WHERE id_pesanan = %s",
                (next_status, next_stok_dipotong, id_pesanan),
            )

            if next_status in ('selesai', 'batal') and order.get('tipe') == 'dine_in' and order.get('id_meja'):
                cur.execute("UPDATE meja SET status = 'kosong' WHERE id_meja = %s", (order['id_meja'],))

            cur.execute("SELECT * FROM pesanan WHERE id_pesanan = %s", (id_pesanan,))
            return jsonify(serialize_row(cur.fetchone())), 200


@pesanan_bp.delete('/<int:id_pesanan>')
@require_auth
def delete_pesanan(id_pesanan: int):
    with db_transaction() as conn:
        with conn.cursor() as cur:
            cur.execute("SELECT * FROM pesanan WHERE id_pesanan = %s FOR UPDATE", (id_pesanan,))
            order = cur.fetchone()
            if not order:
                return jsonify({'error': 'Pesanan tidak ditemukan.'}), 404
            if order.get('status') not in ('draft', 'batal'):
                return (
                    jsonify(
                        {
                            'error': 'Hanya pesanan berstatus Draft atau Batal yang dapat dihapus dari database.'
                        }
                    ),
                    409,
                )
            cur.execute("DELETE FROM pembayaran WHERE id_pesanan = %s", (id_pesanan,))
            cur.execute("DELETE FROM detail_pesanan WHERE id_pesanan = %s", (id_pesanan,))
            cur.execute("DELETE FROM pesanan WHERE id_pesanan = %s", (id_pesanan,))
    return jsonify({'ok': True}), 200
