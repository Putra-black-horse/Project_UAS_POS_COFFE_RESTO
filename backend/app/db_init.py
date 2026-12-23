from datetime import datetime
import bcrypt
from .db import get_connection, db_transaction
from .config import Config


def _column_exists(cursor, table: str, column: str) -> bool:
    cursor.execute(
        """
        SELECT COUNT(*) AS cnt
        FROM information_schema.COLUMNS
        WHERE TABLE_SCHEMA = %s AND TABLE_NAME = %s AND COLUMN_NAME = %s
        """,
        (Config.DB_NAME, table, column),
    )
    row = cursor.fetchone()
    return bool(row and row['cnt'] > 0)


def hash_password(plain: str) -> str:
    return bcrypt.hashpw(plain.encode('utf-8'), bcrypt.gensalt()).decode('utf-8')


def ensure_schema_and_seed() -> None:
    """Memastikan kolom tambahan PRD v1.1 tersedia dan mengisi data awal bila kosong."""
    conn = get_connection(include_db=False)
    try:
        with conn.cursor() as cur:
            cur.execute(
                f"CREATE DATABASE IF NOT EXISTS `{Config.DB_NAME}` "
                "CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci"
            )
        conn.commit()
    finally:
        conn.close()

    with db_transaction() as conn:
        with conn.cursor() as cur:
            # 10 tabel inti sudah dibuat oleh pos_kafe.sql; pastikan jika baru dibuat ulang tetap tersedia
            cur.execute(
                """
                CREATE TABLE IF NOT EXISTS pelanggan (
                  id_pelanggan INT NOT NULL AUTO_INCREMENT,
                  nama VARCHAR(100) NOT NULL,
                  no_telepon VARCHAR(20) NULL,
                  email VARCHAR(100) NULL,
                  alamat TEXT NULL,
                  PRIMARY KEY (id_pelanggan)
                ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
                """
            )
            cur.execute(
                """
                CREATE TABLE IF NOT EXISTS kasir (
                  id_kasir INT NOT NULL AUTO_INCREMENT,
                  nama VARCHAR(100) NOT NULL,
                  username VARCHAR(50) NOT NULL,
                  password VARCHAR(255) NOT NULL,
                  status VARCHAR(20) NULL,
                  PRIMARY KEY (id_kasir),
                  UNIQUE KEY uk_kasir_username (username)
                ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
                """
            )
            cur.execute(
                """
                CREATE TABLE IF NOT EXISTS meja (
                  id_meja INT NOT NULL AUTO_INCREMENT,
                  nomor_meja VARCHAR(20) NOT NULL,
                  kapasitas INT NULL,
                  status VARCHAR(20) NULL,
                  PRIMARY KEY (id_meja),
                  UNIQUE KEY uk_meja_nomor (nomor_meja)
                ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
                """
            )
            cur.execute(
                """
                CREATE TABLE IF NOT EXISTS kategori_menu (
                  id_kategori INT NOT NULL AUTO_INCREMENT,
                  nama_kategori VARCHAR(100) NOT NULL,
                  deskripsi TEXT NULL,
                  PRIMARY KEY (id_kategori)
                ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
                """
            )
            cur.execute(
                """
                CREATE TABLE IF NOT EXISTS stok_bahan (
                  id_bahan INT NOT NULL AUTO_INCREMENT,
                  nama_bahan VARCHAR(100) NOT NULL,
                  satuan VARCHAR(30) NULL,
                  jumlah_stok DECIMAL(12,2) NOT NULL DEFAULT 0,
                  stok_minimum DECIMAL(12,2) NULL,
                  harga_beli DECIMAL(12,2) NULL,
                  PRIMARY KEY (id_bahan)
                ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
                """
            )
            cur.execute(
                """
                CREATE TABLE IF NOT EXISTS menu (
                  id_menu INT NOT NULL AUTO_INCREMENT,
                  id_kategori INT NOT NULL,
                  nama_menu VARCHAR(100) NOT NULL,
                  harga DECIMAL(12,2) NOT NULL,
                  deskripsi TEXT NULL,
                  status VARCHAR(20) NULL,
                  PRIMARY KEY (id_menu),
                  KEY idx_menu_kategori (id_kategori),
                  CONSTRAINT fk_menu_kategori FOREIGN KEY (id_kategori) REFERENCES kategori_menu (id_kategori)
                ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
                """
            )
            cur.execute(
                """
                CREATE TABLE IF NOT EXISTS pesanan (
                  id_pesanan INT NOT NULL AUTO_INCREMENT,
                  kode_pesanan VARCHAR(30) NOT NULL,
                  id_pelanggan INT NULL,
                  id_kasir INT NOT NULL,
                  id_meja INT NULL,
                  tanggal DATETIME NULL,
                  tipe VARCHAR(20) NULL,
                  status VARCHAR(20) NULL,
                  total DECIMAL(12,2) NULL,
                  catatan TEXT NULL,
                  PRIMARY KEY (id_pesanan),
                  UNIQUE KEY uk_pesanan_kode (kode_pesanan),
                  KEY idx_pesanan_pelanggan (id_pelanggan),
                  KEY idx_pesanan_kasir (id_kasir),
                  KEY idx_pesanan_meja (id_meja),
                  CONSTRAINT fk_pesanan_pelanggan FOREIGN KEY (id_pelanggan) REFERENCES pelanggan (id_pelanggan),
                  CONSTRAINT fk_pesanan_kasir FOREIGN KEY (id_kasir) REFERENCES kasir (id_kasir),
                  CONSTRAINT fk_pesanan_meja FOREIGN KEY (id_meja) REFERENCES meja (id_meja)
                ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
                """
            )
            cur.execute(
                """
                CREATE TABLE IF NOT EXISTS detail_pesanan (
                  id_detail INT NOT NULL AUTO_INCREMENT,
                  id_pesanan INT NOT NULL,
                  id_menu INT NOT NULL,
                  qty INT NOT NULL,
                  harga_satuan DECIMAL(12,2) NOT NULL,
                  subtotal DECIMAL(12,2) NULL,
                  catatan VARCHAR(255) NULL,
                  PRIMARY KEY (id_detail),
                  KEY idx_detail_pesanan (id_pesanan),
                  KEY idx_detail_menu (id_menu),
                  CONSTRAINT fk_detail_pesanan FOREIGN KEY (id_pesanan) REFERENCES pesanan (id_pesanan),
                  CONSTRAINT fk_detail_menu FOREIGN KEY (id_menu) REFERENCES menu (id_menu)
                ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
                """
            )
            cur.execute(
                """
                CREATE TABLE IF NOT EXISTS pembayaran (
                  id_pembayaran INT NOT NULL AUTO_INCREMENT,
                  id_pesanan INT NOT NULL,
                  metode VARCHAR(20) NULL,
                  jumlah_bayar DECIMAL(12,2) NULL,
                  kembalian DECIMAL(12,2) NULL,
                  status VARCHAR(20) NULL,
                  waktu_bayar DATETIME NULL,
                  PRIMARY KEY (id_pembayaran),
                  KEY idx_pembayaran_pesanan (id_pesanan),
                  CONSTRAINT fk_pembayaran_pesanan FOREIGN KEY (id_pesanan) REFERENCES pesanan (id_pesanan)
                ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
                """
            )
            cur.execute(
                """
                CREATE TABLE IF NOT EXISTS resep (
                  id_resep INT NOT NULL AUTO_INCREMENT,
                  id_menu INT NOT NULL,
                  id_bahan INT NOT NULL,
                  takaran DECIMAL(12,2) NULL,
                  PRIMARY KEY (id_resep),
                  KEY idx_resep_menu (id_menu),
                  KEY idx_resep_bahan (id_bahan),
                  CONSTRAINT fk_resep_menu FOREIGN KEY (id_menu) REFERENCES menu (id_menu),
                  CONSTRAINT fk_resep_bahan FOREIGN KEY (id_bahan) REFERENCES stok_bahan (id_bahan)
                ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
                """
            )

            # Penyesuaian PRD v1.1
            if not _column_exists(cur, 'pembayaran', 'external_id'):
                cur.execute(
                    "ALTER TABLE pembayaran ADD COLUMN external_id VARCHAR(100) NULL AFTER metode"
                )
            if not _column_exists(cur, 'pembayaran', 'snap_token'):
                cur.execute(
                    "ALTER TABLE pembayaran ADD COLUMN snap_token VARCHAR(255) NULL AFTER external_id"
                )
            if not _column_exists(cur, 'pembayaran', 'payment_url'):
                cur.execute(
                    "ALTER TABLE pembayaran ADD COLUMN payment_url VARCHAR(500) NULL AFTER snap_token"
                )
            if not _column_exists(cur, 'kasir', 'peran'):
                cur.execute(
                    "ALTER TABLE kasir ADD COLUMN peran VARCHAR(20) NOT NULL DEFAULT 'kasir' AFTER status"
                )
            if not _column_exists(cur, 'pesanan', 'stok_dipotong'):
                cur.execute(
                    "ALTER TABLE pesanan ADD COLUMN stok_dipotong TINYINT(1) NOT NULL DEFAULT 0 AFTER catatan"
                )

            cur.execute(
                """
                CREATE TABLE IF NOT EXISTS login_audit_logs (
                  id INT NOT NULL AUTO_INCREMENT,
                  timestamp DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
                  username VARCHAR(100) NOT NULL,
                  ip_address VARCHAR(64) NOT NULL,
                  user_agent VARCHAR(255) NOT NULL,
                  status VARCHAR(40) NOT NULL,
                  catatan VARCHAR(255) NOT NULL,
                  PRIMARY KEY (id),
                  KEY idx_audit_timestamp (timestamp)
                ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
                """
            )
            cur.execute(
                """
                CREATE TABLE IF NOT EXISTS login_rate_limits (
                  throttle_key VARCHAR(128) NOT NULL,
                  failed_attempts INT NOT NULL DEFAULT 0,
                  last_failed_at DATETIME NULL,
                  locked_until DATETIME NULL,
                  PRIMARY KEY (throttle_key)
                ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
                """
            )

            # Seed bila tabel kasir & menu masih kosong
            cur.execute("SELECT COUNT(*) AS cnt FROM kasir")
            kasir_cnt = cur.fetchone()['cnt']
            cur.execute("SELECT COUNT(*) AS cnt FROM menu")
            menu_cnt = cur.fetchone()['cnt']
            if kasir_cnt == 0 and menu_cnt == 0:
                _insert_seed_data(cur)


def reset_demo_database() -> None:
    """Mengembalikan seluruh isi database demo ke kondisi awal yang bersih."""
    with db_transaction() as conn:
        with conn.cursor() as cur:
            cur.execute("SET FOREIGN_KEY_CHECKS = 0")
            for tbl in (
                'resep',
                'pembayaran',
                'detail_pesanan',
                'pesanan',
                'menu',
                'stok_bahan',
                'kategori_menu',
                'meja',
                'kasir',
                'pelanggan',
                'login_audit_logs',
                'login_rate_limits',
            ):
                cur.execute(f"TRUNCATE TABLE `{tbl}`")
            cur.execute("SET FOREIGN_KEY_CHECKS = 1")
            _insert_seed_data(cur)


def _insert_seed_data(cur) -> None:
    now = datetime.now()
    today_prefix = f"ORD-{now.strftime('%Y%m%d')}"

    def at_time(hour: int, minute: int) -> str:
        return now.replace(hour=hour, minute=minute, second=0, microsecond=0).strftime(
            '%Y-%m-%d %H:%M:%S'
        )

    cur.executemany(
        "INSERT INTO kasir (id_kasir, nama, username, password, status, peran) VALUES (%s, %s, %s, %s, %s, %s)",
        [
            (1, 'Raka Pratama', 'kasir1', hash_password('demo123'), 'aktif', 'kasir'),
            (2, 'Siti Rahmawati', 'admin', hash_password('admin123'), 'aktif', 'admin'),
        ],
    )

    cur.executemany(
        "INSERT INTO meja (id_meja, nomor_meja, kapasitas, status) VALUES (%s, %s, %s, %s)",
        [
            (1, 'M01', 2, 'kosong'),
            (2, 'M02', 2, 'kosong'),
            (3, 'M03', 4, 'terisi'),
            (4, 'M04', 4, 'kosong'),
            (5, 'M05', 4, 'reservasi'),
            (6, 'M06', 6, 'kosong'),
            (7, 'M07', 2, 'kosong'),
            (8, 'M08', 8, 'kosong'),
        ],
    )

    cur.executemany(
        "INSERT INTO kategori_menu (id_kategori, nama_kategori, deskripsi) VALUES (%s, %s, %s)",
        [
            (1, 'Espresso Based', 'Racikan kopi berbasis espresso dari biji Arabica pilihan.'),
            (2, 'Non-Coffee', 'Teh seduh, cokelat, dan minuman segar tanpa kopi.'),
            (3, 'Main Course', 'Hidangan utama hangat dari dapur kafe.'),
            (4, 'Pastry', 'Roti lapis dan kue panggang pendamping minum kopi.'),
        ],
    )

    cur.executemany(
        "INSERT INTO stok_bahan (id_bahan, nama_bahan, satuan, jumlah_stok, stok_minimum, harga_beli) VALUES (%s, %s, %s, %s, %s, %s)",
        [
            (1, 'Biji Kopi Arabica', 'gram', 2400.00, 500.00, 280.00),
            (2, 'Susu Segar UHT', 'ml', 4800.00, 1000.00, 22.00),
            (3, 'Gula Aren Cair', 'ml', 1100.00, 300.00, 35.00),
            (4, 'Bubuk Matcha Uji', 'gram', 180.00, 200.00, 850.00),
            (5, 'Daun Teh Hitam', 'gram', 950.00, 200.00, 190.00),
            (6, 'Lemon Segar', 'pcs', 24.00, 8.00, 2500.00),
            (7, 'Sirloin Sapi', 'gram', 2200.00, 600.00, 240.00),
            (8, 'Kentang & Sayur Panggang', 'gram', 3000.00, 800.00, 40.00),
            (9, 'Adonan Croissant Butter', 'pcs', 18.00, 6.00, 8500.00),
            (10, 'Keju Cream & Cokelat', 'gram', 420.00, 450.00, 140.00),
        ],
    )

    cur.executemany(
        "INSERT INTO menu (id_menu, id_kategori, nama_menu, harga, deskripsi, status) VALUES (%s, %s, %s, %s, %s, %s)",
        [
            (1, 1, 'Caffe Latte', 28000.00, 'Double espresso dengan steamed susu segar berbusa halus.', 'tersedia'),
            (2, 1, 'Kopi Susu Gula Aren', 26000.00, 'Espresso house blend, susu segar, dan gula aren organik.', 'tersedia'),
            (3, 1, 'Americano Panas / Es', 22000.00, 'Ekstraksi espresso murni dengan air mineral sejuk atau panas.', 'tersedia'),
            (4, 2, 'Iced Lemon Tea', 20000.00, 'Seduhan teh hitam dingin dengan perasan lemon segar.', 'tersedia'),
            (5, 2, 'Matcha Latte', 30000.00, 'Bubuk matcha Jepang dikocok bersama susu segar dingin.', 'tersedia'),
            (6, 2, 'Classic Dark Chocolate', 27000.00, 'Minuman cokelat pekat dengan campuran susu hangat.', 'tersedia'),
            (7, 3, 'Sirloin Steak Sketsa', 88000.00, 'Daging sirloin panggang dengan kentang panggang dan mentega herbal.', 'tersedia'),
            (8, 3, 'Beef Steak Rice Bowl', 52000.00, 'Potongan daging sapi panggang saus lada hitam dan sayuran.', 'tersedia'),
            (9, 3, 'Crispy Wedges Platter', 32000.00, 'Kentang panggang berbumbu rosemary dengan saus keju.', 'tersedia'),
            (10, 4, 'Butter Croissant', 24000.00, 'Croissant lapis renyah dipanggang hangat setiap pagi.', 'tersedia'),
            (11, 4, 'Pain au Chocolat', 27000.00, 'Pastry renyah dengan isian cokelat batang panggang.', 'tersedia'),
            (12, 4, 'Croissant Almond', 29000.00, 'Croissant panggang dengan krim almon manis dan irisan almon.', 'habis'),
        ],
    )

    cur.executemany(
        "INSERT INTO resep (id_resep, id_menu, id_bahan, takaran) VALUES (%s, %s, %s, %s)",
        [
            (1, 1, 1, 18.00),
            (2, 1, 2, 150.00),
            (3, 2, 1, 18.00),
            (4, 2, 2, 140.00),
            (5, 2, 3, 25.00),
            (6, 3, 1, 18.00),
            (7, 4, 5, 8.00),
            (8, 4, 6, 0.50),
            (9, 5, 4, 12.00),
            (10, 5, 2, 160.00),
            (11, 6, 10, 30.00),
            (12, 6, 2, 160.00),
            (13, 7, 7, 200.00),
            (14, 7, 8, 150.00),
            (15, 8, 7, 120.00),
            (16, 8, 8, 100.00),
            (17, 9, 8, 220.00),
            (18, 9, 10, 25.00),
            (19, 10, 9, 1.00),
            (20, 11, 9, 1.00),
            (21, 11, 10, 25.00),
            (22, 12, 9, 1.00),
            (23, 12, 10, 20.00),
        ],
    )

    cur.executemany(
        "INSERT INTO pelanggan (id_pelanggan, nama, no_telepon, email, alamat) VALUES (%s, %s, %s, %s, %s)",
        [
            (1, 'Nadia Kusuma', '0812-3401-8890', 'nadia.kusuma@mail.id', 'Jl. Melati No. 14, Bandung'),
            (2, 'Bagas Wijaya', '0856-7712-3341', 'bagas.w@mail.id', 'Komplek Bumi Asri Blok C2'),
            (3, 'Clara Tanoto', '0813-9902-1145', 'clara.tan@mail.id', 'Jl. Cempaka Putih No. 8'),
        ],
    )

    cur.executemany(
        "INSERT INTO pesanan (id_pesanan, kode_pesanan, id_pelanggan, id_kasir, id_meja, tanggal, tipe, status, total, catatan, stok_dipotong) VALUES (%s, %s, %s, %s, %s, %s, %s, %s, %s, %s, %s)",
        [
            (1, f'{today_prefix}-001', 1, 1, 1, at_time(9, 15), 'dine_in', 'selesai', 54000.00, 'Gula aren terpisah', 1),
            (2, f'{today_prefix}-002', None, 1, None, at_time(10, 40), 'takeaway', 'selesai', 50000.00, 'Kantong kertas', 1),
            (3, f'{today_prefix}-003', 2, 1, 3, at_time(11, 20), 'dine_in', 'proses', 116000.00, 'Steak tingkat kematangan medium', 1),
        ],
    )

    cur.executemany(
        "INSERT INTO detail_pesanan (id_detail, id_pesanan, id_menu, qty, harga_satuan, subtotal, catatan) VALUES (%s, %s, %s, %s, %s, %s, %s)",
        [
            (1, 1, 2, 1, 26000.00, 26000.00, 'Less ice'),
            (2, 1, 1, 1, 28000.00, 28000.00, 'Extra hot'),
            (3, 2, 5, 1, 30000.00, 30000.00, 'Less sugar'),
            (4, 2, 4, 1, 20000.00, 20000.00, None),
            (5, 3, 7, 1, 88000.00, 88000.00, 'Medium well'),
            (6, 3, 1, 1, 28000.00, 28000.00, None),
        ],
    )

    cur.executemany(
        "INSERT INTO pembayaran (id_pembayaran, id_pesanan, metode, external_id, snap_token, payment_url, jumlah_bayar, kembalian, status, waktu_bayar) VALUES (%s, %s, %s, %s, %s, %s, %s, %s, %s, %s)",
        [
            (1, 1, 'tunai', None, None, None, 100000.00, 46000.00, 'lunas', at_time(9, 17)),
            (2, 2, 'qris', f'MDT-SBX-{today_prefix}-002', 'snap-demo-token-002', None, 50000.00, 0.00, 'lunas', at_time(10, 41)),
            (3, 3, 'ewallet', f'MDT-SBX-{today_prefix}-003', 'snap-demo-token-003', None, 116000.00, 0.00, 'lunas', at_time(11, 22)),
        ],
    )

    cur.execute(
        "INSERT INTO login_audit_logs (timestamp, username, ip_address, user_agent, status, catatan) VALUES (%s, %s, %s, %s, %s, %s)",
        (at_time(8, 0), 'kasir1', '127.0.0.1', 'POS-Laragon-Seed', 'berhasil', 'Data awal demo dimuat'),
    )
