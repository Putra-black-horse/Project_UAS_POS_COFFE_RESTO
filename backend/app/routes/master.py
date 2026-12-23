from flask import Blueprint, g, jsonify, request
from pymysql.err import IntegrityError
from ..auth_utils import get_current_user_role, require_admin, require_auth
from ..db import db_transaction, serialize_row, serialize_rows
from ..db_init import hash_password

master_bp = Blueprint('master', __name__, url_prefix='/api')


# ==========================================
# MEJA (CRUD)
# ==========================================
@master_bp.get('/meja')
@require_auth
def list_meja():
    with db_transaction() as conn:
        with conn.cursor() as cur:
            cur.execute("SELECT * FROM meja ORDER BY nomor_meja ASC")
            return jsonify(serialize_rows(cur.fetchall())), 200


@master_bp.post('/meja')
@require_auth
def create_meja():
    data = request.get_json(silent=True) or {}
    nomor_meja = str(data.get('nomor_meja', '')).strip().upper()
    kapasitas = int(data.get('kapasitas') or 4)
    status = str(data.get('status') or 'kosong')
    if not nomor_meja:
        return jsonify({'error': 'Nomor meja wajib diisi.'}), 400
    if kapasitas < 1:
        return jsonify({'error': 'Kapasitas kursi minimal 1.'}), 400

    try:
        with db_transaction() as conn:
            with conn.cursor() as cur:
                cur.execute(
                    "INSERT INTO meja (nomor_meja, kapasitas, status) VALUES (%s, %s, %s)",
                    (nomor_meja, kapasitas, status),
                )
                new_id = cur.lastrowid
                cur.execute("SELECT * FROM meja WHERE id_meja = %s", (new_id,))
                return jsonify(serialize_row(cur.fetchone())), 201
    except IntegrityError:
        return jsonify({'error': f'Nomor meja {nomor_meja} sudah terdaftar.'}), 409


@master_bp.put('/meja/<int:id_meja>')
@require_auth
def update_meja(id_meja: int):
    data = request.get_json(silent=True) or {}
    nomor_meja = str(data.get('nomor_meja', '')).strip().upper()
    kapasitas = int(data.get('kapasitas') or 4)
    status = str(data.get('status') or 'kosong')
    if not nomor_meja:
        return jsonify({'error': 'Nomor meja wajib diisi.'}), 400

    try:
        with db_transaction() as conn:
            with conn.cursor() as cur:
                cur.execute(
                    "UPDATE meja SET nomor_meja = %s, kapasitas = %s, status = %s WHERE id_meja = %s",
                    (nomor_meja, kapasitas, status, id_meja),
                )
                if cur.rowcount == 0:
                    cur.execute("SELECT * FROM meja WHERE id_meja = %s", (id_meja,))
                    if not cur.fetchone():
                        return jsonify({'error': 'Meja tidak ditemukan.'}), 404
                cur.execute("SELECT * FROM meja WHERE id_meja = %s", (id_meja,))
                return jsonify(serialize_row(cur.fetchone())), 200
    except IntegrityError:
        return jsonify({'error': f'Nomor meja {nomor_meja} sudah digunakan.'}), 409


@master_bp.patch('/meja/<int:id_meja>/status')
@require_auth
def update_meja_status(id_meja: int):
    data = request.get_json(silent=True) or {}
    status = str(data.get('status', '')).strip()
    if status not in ('kosong', 'terisi', 'reservasi'):
        return jsonify({'error': 'Status meja harus kosong, terisi, atau reservasi.'}), 400

    with db_transaction() as conn:
        with conn.cursor() as cur:
            cur.execute("UPDATE meja SET status = %s WHERE id_meja = %s", (status, id_meja))
            cur.execute("SELECT * FROM meja WHERE id_meja = %s", (id_meja,))
            row = cur.fetchone()
            if not row:
                return jsonify({'error': 'Meja tidak ditemukan.'}), 404
            return jsonify(serialize_row(row)), 200


@master_bp.delete('/meja/<int:id_meja>')
@require_auth
def delete_meja(id_meja: int):
    try:
        with db_transaction() as conn:
            with conn.cursor() as cur:
                cur.execute("DELETE FROM meja WHERE id_meja = %s", (id_meja,))
                if cur.rowcount == 0:
                    return jsonify({'error': 'Meja tidak ditemukan.'}), 404
        return jsonify({'ok': True}), 200
    except IntegrityError:
        return jsonify({'error': 'Meja tidak dapat dihapus karena memiliki riwayat pesanan.'}), 409


# ==========================================
# KATEGORI MENU (CRUD)
# ==========================================
@master_bp.get('/kategori-menu')
@require_auth
def list_kategori():
    with db_transaction() as conn:
        with conn.cursor() as cur:
            cur.execute("SELECT * FROM kategori_menu ORDER BY id_kategori ASC")
            return jsonify(serialize_rows(cur.fetchall())), 200


@master_bp.post('/kategori-menu')
@require_auth
def create_kategori():
    data = request.get_json(silent=True) or {}
    nama = str(data.get('nama_kategori', '')).strip()
    deskripsi = (data.get('deskripsi') or '').strip() or None
    if not nama:
        return jsonify({'error': 'Nama kategori wajib diisi.'}), 400

    with db_transaction() as conn:
        with conn.cursor() as cur:
            cur.execute(
                "INSERT INTO kategori_menu (nama_kategori, deskripsi) VALUES (%s, %s)",
                (nama, deskripsi),
            )
            cur.execute("SELECT * FROM kategori_menu WHERE id_kategori = %s", (cur.lastrowid,))
            return jsonify(serialize_row(cur.fetchone())), 201


@master_bp.put('/kategori-menu/<int:id_kategori>')
@require_auth
def update_kategori(id_kategori: int):
    data = request.get_json(silent=True) or {}
    nama = str(data.get('nama_kategori', '')).strip()
    deskripsi = (data.get('deskripsi') or '').strip() or None
    if not nama:
        return jsonify({'error': 'Nama kategori wajib diisi.'}), 400

    with db_transaction() as conn:
        with conn.cursor() as cur:
            cur.execute(
                "UPDATE kategori_menu SET nama_kategori = %s, deskripsi = %s WHERE id_kategori = %s",
                (nama, deskripsi, id_kategori),
            )
            cur.execute("SELECT * FROM kategori_menu WHERE id_kategori = %s", (id_kategori,))
            row = cur.fetchone()
            if not row:
                return jsonify({'error': 'Kategori tidak ditemukan.'}), 404
            return jsonify(serialize_row(row)), 200


@master_bp.delete('/kategori-menu/<int:id_kategori>')
@require_auth
def delete_kategori(id_kategori: int):
    try:
        with db_transaction() as conn:
            with conn.cursor() as cur:
                cur.execute("DELETE FROM kategori_menu WHERE id_kategori = %s", (id_kategori,))
                if cur.rowcount == 0:
                    return jsonify({'error': 'Kategori tidak ditemukan.'}), 404
        return jsonify({'ok': True}), 200
    except IntegrityError:
        return jsonify({'error': 'Kategori masih digunakan oleh item menu.'}), 409


# ==========================================
# MENU & RESEP (CRUD)
# ==========================================
@master_bp.get('/menu')
@require_auth
def list_menu():
    with db_transaction() as conn:
        with conn.cursor() as cur:
            cur.execute("SELECT * FROM menu ORDER BY id_menu ASC")
            return jsonify(serialize_rows(cur.fetchall())), 200


@master_bp.post('/menu')
@require_auth
def create_menu():
    data = request.get_json(silent=True) or {}
    nama_menu = str(data.get('nama_menu', '')).strip()
    id_kategori = int(data.get('id_kategori') or 0)
    harga = float(data.get('harga') or 0)
    deskripsi = (data.get('deskripsi') or '').strip() or None
    status = str(data.get('status') or 'tersedia')

    if not nama_menu or id_kategori <= 0 or harga <= 0:
        return jsonify({'error': 'Nama menu, kategori, dan harga (> 0) wajib diisi.'}), 400

    with db_transaction() as conn:
        with conn.cursor() as cur:
            cur.execute(
                "INSERT INTO menu (id_kategori, nama_menu, harga, deskripsi, status) VALUES (%s, %s, %s, %s, %s)",
                (id_kategori, nama_menu, harga, deskripsi, status),
            )
            cur.execute("SELECT * FROM menu WHERE id_menu = %s", (cur.lastrowid,))
            return jsonify(serialize_row(cur.fetchone())), 201


@master_bp.put('/menu/<int:id_menu>')
@require_auth
def update_menu(id_menu: int):
    data = request.get_json(silent=True) or {}
    nama_menu = str(data.get('nama_menu', '')).strip()
    id_kategori = int(data.get('id_kategori') or 0)
    harga = float(data.get('harga') or 0)
    deskripsi = (data.get('deskripsi') or '').strip() or None
    status = str(data.get('status') or 'tersedia')

    if not nama_menu or id_kategori <= 0 or harga <= 0:
        return jsonify({'error': 'Nama menu, kategori, dan harga (> 0) wajib diisi.'}), 400

    with db_transaction() as conn:
        with conn.cursor() as cur:
            cur.execute(
                """
                UPDATE menu
                SET id_kategori = %s, nama_menu = %s, harga = %s, deskripsi = %s, status = %s
                WHERE id_menu = %s
                """,
                (id_kategori, nama_menu, harga, deskripsi, status, id_menu),
            )
            cur.execute("SELECT * FROM menu WHERE id_menu = %s", (id_menu,))
            row = cur.fetchone()
            if not row:
                return jsonify({'error': 'Menu tidak ditemukan.'}), 404
            return jsonify(serialize_row(row)), 200


@master_bp.patch('/menu/<int:id_menu>/status')
@require_auth
def toggle_menu_status(id_menu: int):
    data = request.get_json(silent=True) or {}
    with db_transaction() as conn:
        with conn.cursor() as cur:
            cur.execute("SELECT * FROM menu WHERE id_menu = %s", (id_menu,))
            row = cur.fetchone()
            if not row:
                return jsonify({'error': 'Menu tidak ditemukan.'}), 404
            next_status = data.get('status') or ('habis' if row['status'] == 'tersedia' else 'tersedia')
            cur.execute("UPDATE menu SET status = %s WHERE id_menu = %s", (next_status, id_menu))
            cur.execute("SELECT * FROM menu WHERE id_menu = %s", (id_menu,))
            return jsonify(serialize_row(cur.fetchone())), 200


@master_bp.delete('/menu/<int:id_menu>')
@require_auth
def delete_menu(id_menu: int):
    try:
        with db_transaction() as conn:
            with conn.cursor() as cur:
                cur.execute("SELECT COUNT(*) AS cnt FROM detail_pesanan WHERE id_menu = %s", (id_menu,))
                if cur.fetchone()['cnt'] > 0:
                    return (
                        jsonify(
                            {
                                'error': 'Menu sudah tercatat pada riwayat transaksi. Tandai sebagai Habis saja jika tidak dijual lagi.'
                            }
                        ),
                        409,
                    )
                cur.execute("DELETE FROM resep WHERE id_menu = %s", (id_menu,))
                cur.execute("DELETE FROM menu WHERE id_menu = %s", (id_menu,))
                if cur.rowcount == 0:
                    return jsonify({'error': 'Menu tidak ditemukan.'}), 404
        return jsonify({'ok': True}), 200
    except IntegrityError:
        return jsonify({'error': 'Menu tidak dapat dihapus karena masih digunakan.'}), 409


@master_bp.get('/resep')
@require_auth
def list_resep():
    with db_transaction() as conn:
        with conn.cursor() as cur:
            cur.execute("SELECT * FROM resep ORDER BY id_resep ASC")
            return jsonify(serialize_rows(cur.fetchall())), 200


@master_bp.put('/menu/<int:id_menu>/resep')
@require_auth
def save_menu_recipes(id_menu: int):
    data = request.get_json(silent=True) or {}
    entries = data.get('entries', [])

    with db_transaction() as conn:
        with conn.cursor() as cur:
            cur.execute("SELECT id_menu FROM menu WHERE id_menu = %s", (id_menu,))
            if not cur.fetchone():
                return jsonify({'error': 'Menu tidak ditemukan.'}), 404

            cur.execute("DELETE FROM resep WHERE id_menu = %s", (id_menu,))
            for entry in entries:
                id_bahan = int(entry.get('id_bahan') or 0)
                takaran = float(entry.get('takaran') or 0)
                if id_bahan > 0 and takaran > 0:
                    cur.execute(
                        "INSERT INTO resep (id_menu, id_bahan, takaran) VALUES (%s, %s, %s)",
                        (id_menu, id_bahan, takaran),
                    )
            cur.execute("SELECT * FROM resep WHERE id_menu = %s ORDER BY id_resep ASC", (id_menu,))
            return jsonify(serialize_rows(cur.fetchall())), 200


# ==========================================
# STOK BAHAN (CRUD + RESTOCK)
# ==========================================
@master_bp.get('/stok-bahan')
@require_auth
def list_stok_bahan():
    with db_transaction() as conn:
        with conn.cursor() as cur:
            cur.execute("SELECT * FROM stok_bahan ORDER BY id_bahan ASC")
            return jsonify(serialize_rows(cur.fetchall())), 200


@master_bp.post('/stok-bahan')
@require_auth
def create_stok_bahan():
    data = request.get_json(silent=True) or {}
    nama_bahan = str(data.get('nama_bahan', '')).strip()
    satuan = str(data.get('satuan') or 'gram').strip()
    jumlah_stok = float(data.get('jumlah_stok') or 0)
    stok_minimum = float(data.get('stok_minimum') or 0)
    harga_beli = float(data.get('harga_beli') or 0)

    if not nama_bahan:
        return jsonify({'error': 'Nama bahan wajib diisi.'}), 400

    with db_transaction() as conn:
        with conn.cursor() as cur:
            cur.execute(
                """
                INSERT INTO stok_bahan (nama_bahan, satuan, jumlah_stok, stok_minimum, harga_beli)
                VALUES (%s, %s, %s, %s, %s)
                """,
                (nama_bahan, satuan, jumlah_stok, stok_minimum, harga_beli),
            )
            cur.execute("SELECT * FROM stok_bahan WHERE id_bahan = %s", (cur.lastrowid,))
            return jsonify(serialize_row(cur.fetchone())), 201


@master_bp.put('/stok-bahan/<int:id_bahan>')
@require_auth
def update_stok_bahan(id_bahan: int):
    data = request.get_json(silent=True) or {}
    nama_bahan = str(data.get('nama_bahan', '')).strip()
    satuan = str(data.get('satuan') or 'gram').strip()
    jumlah_stok = float(data.get('jumlah_stok') or 0)
    stok_minimum = float(data.get('stok_minimum') or 0)
    harga_beli = float(data.get('harga_beli') or 0)

    if not nama_bahan:
        return jsonify({'error': 'Nama bahan wajib diisi.'}), 400

    with db_transaction() as conn:
        with conn.cursor() as cur:
            cur.execute(
                """
                UPDATE stok_bahan
                SET nama_bahan = %s, satuan = %s, jumlah_stok = %s, stok_minimum = %s, harga_beli = %s
                WHERE id_bahan = %s
                """,
                (nama_bahan, satuan, jumlah_stok, stok_minimum, harga_beli, id_bahan),
            )
            cur.execute("SELECT * FROM stok_bahan WHERE id_bahan = %s", (id_bahan,))
            row = cur.fetchone()
            if not row:
                return jsonify({'error': 'Bahan baku tidak ditemukan.'}), 404
            return jsonify(serialize_row(row)), 200


@master_bp.post('/stok-bahan/<int:id_bahan>/restock')
@require_auth
def restock_bahan(id_bahan: int):
    data = request.get_json(silent=True) or {}
    qty_added = float(data.get('qty_added') or 0)
    new_harga_beli = data.get('harga_beli')
    if qty_added <= 0:
        return jsonify({'error': 'Jumlah stok masuk harus lebih dari 0.'}), 400

    with db_transaction() as conn:
        with conn.cursor() as cur:
            cur.execute("SELECT * FROM stok_bahan WHERE id_bahan = %s FOR UPDATE", (id_bahan,))
            row = cur.fetchone()
            if not row:
                return jsonify({'error': 'Bahan baku tidak ditemukan.'}), 404

            next_qty = round(float(row['jumlah_stok']) + qty_added, 2)
            next_price = (
                float(new_harga_beli)
                if new_harga_beli is not None and float(new_harga_beli) > 0
                else float(row['harga_beli'] or 0)
            )
            cur.execute(
                "UPDATE stok_bahan SET jumlah_stok = %s, harga_beli = %s WHERE id_bahan = %s",
                (next_qty, next_price, id_bahan),
            )
            cur.execute("SELECT * FROM stok_bahan WHERE id_bahan = %s", (id_bahan,))
            return jsonify(serialize_row(cur.fetchone())), 200


@master_bp.delete('/stok-bahan/<int:id_bahan>')
@require_auth
def delete_stok_bahan(id_bahan: int):
    try:
        with db_transaction() as conn:
            with conn.cursor() as cur:
                cur.execute("DELETE FROM stok_bahan WHERE id_bahan = %s", (id_bahan,))
                if cur.rowcount == 0:
                    return jsonify({'error': 'Bahan baku tidak ditemukan.'}), 404
        return jsonify({'ok': True}), 200
    except IntegrityError:
        return jsonify({'error': 'Bahan baku masih dipakai dalam resep menu.'}), 409


# ==========================================
# PELANGGAN (CRUD)
# ==========================================
@master_bp.get('/pelanggan')
@require_auth
def list_pelanggan():
    with db_transaction() as conn:
        with conn.cursor() as cur:
            cur.execute("SELECT * FROM pelanggan ORDER BY id_pelanggan ASC")
            return jsonify(serialize_rows(cur.fetchall())), 200


@master_bp.post('/pelanggan')
@require_auth
def create_pelanggan():
    data = request.get_json(silent=True) or {}
    nama = str(data.get('nama', '')).strip()
    no_telepon = (data.get('no_telepon') or '').strip() or None
    email = (data.get('email') or '').strip() or None
    alamat = (data.get('alamat') or '').strip() or None
    if not nama:
        return jsonify({'error': 'Nama pelanggan wajib diisi.'}), 400

    with db_transaction() as conn:
        with conn.cursor() as cur:
            cur.execute(
                "INSERT INTO pelanggan (nama, no_telepon, email, alamat) VALUES (%s, %s, %s, %s)",
                (nama, no_telepon, email, alamat),
            )
            cur.execute("SELECT * FROM pelanggan WHERE id_pelanggan = %s", (cur.lastrowid,))
            return jsonify(serialize_row(cur.fetchone())), 201


@master_bp.put('/pelanggan/<int:id_pelanggan>')
@require_auth
def update_pelanggan(id_pelanggan: int):
    data = request.get_json(silent=True) or {}
    nama = str(data.get('nama', '')).strip()
    no_telepon = (data.get('no_telepon') or '').strip() or None
    email = (data.get('email') or '').strip() or None
    alamat = (data.get('alamat') or '').strip() or None
    if not nama:
        return jsonify({'error': 'Nama pelanggan wajib diisi.'}), 400

    with db_transaction() as conn:
        with conn.cursor() as cur:
            cur.execute(
                """
                UPDATE pelanggan
                SET nama = %s, no_telepon = %s, email = %s, alamat = %s
                WHERE id_pelanggan = %s
                """,
                (nama, no_telepon, email, alamat, id_pelanggan),
            )
            cur.execute("SELECT * FROM pelanggan WHERE id_pelanggan = %s", (id_pelanggan,))
            row = cur.fetchone()
            if not row:
                return jsonify({'error': 'Pelanggan tidak ditemukan.'}), 404
            return jsonify(serialize_row(row)), 200


@master_bp.delete('/pelanggan/<int:id_pelanggan>')
@require_auth
def delete_pelanggan(id_pelanggan: int):
    with db_transaction() as conn:
        with conn.cursor() as cur:
            # Lepaskan relasi opsional pada pesanan lama sebelum menghapus pelanggan
            cur.execute("UPDATE pesanan SET id_pelanggan = NULL WHERE id_pelanggan = %s", (id_pelanggan,))
            cur.execute("DELETE FROM pelanggan WHERE id_pelanggan = %s", (id_pelanggan,))
            if cur.rowcount == 0:
                return jsonify({'error': 'Pelanggan tidak ditemukan.'}), 404
    return jsonify({'ok': True}), 200


# ==========================================
# KASIR (CRUD)
# ==========================================
@master_bp.get('/kasir')
@require_admin
def list_kasir():
    with db_transaction() as conn:
        with conn.cursor() as cur:
            cur.execute("SELECT id_kasir, nama, username, status, peran FROM kasir ORDER BY id_kasir ASC")
            return jsonify(serialize_rows(cur.fetchall())), 200


@master_bp.post('/kasir')
@require_admin
def create_kasir():
    data = request.get_json(silent=True) or {}
    nama = str(data.get('nama', '')).strip()
    username = str(data.get('username', '')).strip()
    password = str(data.get('password', ''))
    peran = str(data.get('peran') or 'kasir')

    if not nama or not username or len(password) < 4:
        return jsonify({'error': 'Nama, username, dan kata sandi minimal 4 karakter wajib diisi.'}), 400
    if peran not in ('kasir', 'admin'):
        return jsonify({'error': 'Peran akun tidak valid.'}), 400

    try:
        with db_transaction() as conn:
            with conn.cursor() as cur:
                cur.execute(
                    "INSERT INTO kasir (nama, username, password, status, peran) VALUES (%s, %s, %s, 'aktif', %s)",
                    (nama, username, hash_password(password), peran),
                )
                cur.execute(
                    "SELECT id_kasir, nama, username, status, peran FROM kasir WHERE id_kasir = %s",
                    (cur.lastrowid,),
                )
                return jsonify(serialize_row(cur.fetchone())), 201
    except IntegrityError:
        return jsonify({'error': f'Username "{username}" sudah digunakan.'}), 409


@master_bp.put('/kasir/<int:id_kasir>')
@require_admin
def update_kasir(id_kasir: int):
    data = request.get_json(silent=True) or {}
    nama = str(data.get('nama', '')).strip()
    peran = str(data.get('peran') or 'kasir')
    if not nama:
        return jsonify({'error': 'Nama petugas wajib diisi.'}), 400
    if peran not in ('kasir', 'admin'):
        return jsonify({'error': 'Peran akun tidak valid.'}), 400

    with db_transaction() as conn:
        with conn.cursor() as cur:
            cur.execute(
                "UPDATE kasir SET nama = %s, peran = %s WHERE id_kasir = %s",
                (nama, peran, id_kasir),
            )
            cur.execute(
                "SELECT id_kasir, nama, username, status, peran FROM kasir WHERE id_kasir = %s",
                (id_kasir,),
            )
            row = cur.fetchone()
            if not row:
                return jsonify({'error': 'Akun kasir tidak ditemukan.'}), 404
            return jsonify(serialize_row(row)), 200


@master_bp.patch('/kasir/<int:id_kasir>/status')
@require_admin
def toggle_kasir_status(id_kasir: int):
    if g.current_user['id_kasir'] == id_kasir:
        return jsonify({'error': 'Tidak dapat menonaktifkan akun yang sedang dipakai.'}), 400

    with db_transaction() as conn:
        with conn.cursor() as cur:
            cur.execute("SELECT status FROM kasir WHERE id_kasir = %s", (id_kasir,))
            row = cur.fetchone()
            if not row:
                return jsonify({'error': 'Akun kasir tidak ditemukan.'}), 404
            next_status = 'nonaktif' if row['status'] == 'aktif' else 'aktif'
            cur.execute("UPDATE kasir SET status = %s WHERE id_kasir = %s", (next_status, id_kasir))
            cur.execute(
                "SELECT id_kasir, nama, username, status, peran FROM kasir WHERE id_kasir = %s",
                (id_kasir,),
            )
            return jsonify(serialize_row(cur.fetchone())), 200


@master_bp.patch('/kasir/<int:id_kasir>/password')
@require_auth
def update_kasir_password(id_kasir: int):
    current_role = get_current_user_role(g.current_user['id_kasir'])
    if current_role is None:
        return jsonify({'error': 'Akun tidak aktif atau tidak ditemukan.'}), 403
    if g.current_user['id_kasir'] != id_kasir and current_role != 'admin':
        return jsonify({'error': 'Kasir hanya dapat mengubah kata sandi akunnya sendiri.'}), 403

    data = request.get_json(silent=True) or {}
    password = str(data.get('password', ''))
    if len(password) < 4:
        return jsonify({'error': 'Kata sandi baru minimal 4 karakter.'}), 400

    with db_transaction() as conn:
        with conn.cursor() as cur:
            cur.execute(
                "UPDATE kasir SET password = %s WHERE id_kasir = %s",
                (hash_password(password), id_kasir),
            )
            if cur.rowcount == 0:
                return jsonify({'error': 'Akun kasir tidak ditemukan.'}), 404
    return jsonify({'ok': True}), 200


@master_bp.delete('/kasir/<int:id_kasir>')
@require_admin
def delete_kasir(id_kasir: int):
    if g.current_user['id_kasir'] == id_kasir:
        return jsonify({'error': 'Tidak dapat menghapus akun yang sedang aktif masuk.'}), 400
    try:
        with db_transaction() as conn:
            with conn.cursor() as cur:
                cur.execute("DELETE FROM kasir WHERE id_kasir = %s", (id_kasir,))
                if cur.rowcount == 0:
                    return jsonify({'error': 'Akun kasir tidak ditemukan.'}), 404
        return jsonify({'ok': True}), 200
    except IntegrityError:
        return jsonify({'error': 'Akun kasir memiliki riwayat transaksi. Nonaktifkan saja akun ini.'}), 409
