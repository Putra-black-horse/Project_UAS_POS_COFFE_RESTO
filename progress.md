# Progress Proyek: Sistem Manajemen POS Kafe & Restoran (`pos_kafe`)

Dokumen ini merangkum hasil analisa kondisi proyek, modul yang sudah selesai dikerjakan, integrasi CRUD penuh ke database MySQL Laragon, serta konfigurasi Payment Gateway Midtrans Sandbox/Demo sesuai [prd-sistem-manajemen-pos-kafe-restoran.md](prd-sistem-manajemen-pos-kafe-restoran.md).

---

## 1. Analisa Kondisi Proyek

### Kondisi Sebelum Pembaruan Ini
- **Database (`pos_kafe.sql`):** Skema 10 tabel (`pelanggan`, `kasir`, `meja`, `kategori_menu`, `stok_bahan`, `menu`, `pesanan`, `detail_pesanan`, `pembayaran`, `resep`) sudah tersedia di MySQL Laragon (`127.0.0.1:3307`), namun masih kosong (0 baris) dan belum memiliki kolom tambahan PRD v1.1 (`external_id`, `snap_token`, `payment_url`, `peran`, `stok_dipotong`) maupun tabel audit/rate-limit login.
- **Frontend (`frontend/`):** Antarmuka React + TypeScript + Tailwind CSS v4 dengan tema *Hand-Drawn Café Sketch*, sidebar kiri lipat, tampilan responsif HP/tablet/desktop, dan pratinjau cetak struk thermal sudah selesai dibangun, tetapi seluruh datanya masih tersimpan di memori dan `localStorage` (`seedData.ts`), belum terhubung ke server API maupun MySQL.
- **Backend (`backend/`):** Belum tersedia server Python Flask dan endpoint REST API untuk autentikasi, CRUD, transaksi ACID, serta integrasi Midtrans Sandbox.

### Pembaruan yang Diselesaikan
1. **Backend Python Flask (`backend/`) terhubung ke MySQL Laragon (`pos_kafe` di port `3307`):**
   - Konfigurasi koneksi, environment variables, dan pooling transaksi ACID (`backend/app/config.py`, `backend/app/db.py`).
   - Migrasi skema otomatis dan seeding data awal realistis (`backend/app/db_init.py` dan `backend/sql/schema_extensions.sql`).
2. **Integrasi Frontend ke REST API (`frontend/src/services/apiClient.ts`, `frontend/src/context/PosContext.tsx`):**
   - Seluruh operasi baca, tambah, ubah, hapus, transaksi tunai, dan transaksi digital kini langsung membaca serta menyimpan data ke MySQL Laragon melalui JWT `Bearer` token.
3. **Konfigurasi Payment Gateway Midtrans Sandbox & Demo Simulator (`backend/app/midtrans_service.py`, `backend/app/routes/payments.py`, `frontend/src/components/MidtransSnapModal.tsx`).**

---

## 2. Status Implementasi Berdasarkan PRD & Roadmap

| Modul / Fase PRD | Status | Cakupan Implementasi |
| :--- | :--- | :--- |
| **Modul 1: Autentikasi, Kasir & Keamanan Login** | Selesai | Hash kata sandi `bcrypt`, JWT (`PyJWT`), tolak akun `nonaktif`, rate limit 5x gagal / 5 menit -> kunci 15 menit (`HTTP 429`), CAPTCHA adaptif setelah 3x gagal (diverifikasi server-side), pesan error seragam anti-enumerasi, dan tabel `login_audit_logs`. |
| **Modul 2: Layar Kasir POS & Pesanan** | Selesai | Split-screen menu & keranjang, mode `dine_in` / `takeaway`, catatan per item & pesanan, kode otomatis (`ORD-YYYYMMDD-XXX`), pencarian cepat (`Ctrl+K`), dan siklus `draft` -> `proses` -> `selesai` / `batal`. |
| **Modul 3: Manajemen Meja** | Selesai | CRUD meja penuh, perubahan otomatis ke `terisi` saat order `dine_in` dibuat, kembali `kosong` saat `selesai` atau `batal`, dan toggle manual `reservasi`. |
| **Modul 4: Kategori, Menu & Resep** | Selesai | CRUD kategori menu, CRUD item menu, stempel *"Habis"* di layar POS, serta pemetaan komposisi `resep` per menu dengan kalkulasi estimasi HPP. |
| **Modul 5: Inventori & Stok Bahan** | Selesai | CRUD bahan baku, restock stok masuk, peringatan *low-stock* (`jumlah_stok <= stok_minimum`), pemotongan stok otomatis saat transaksi `lunas`, dan pengembalian stok otomatis saat pesanan `batal`. |
| **Modul 6: Pembayaran, Midtrans Sandbox & Struk** | Selesai | Multi-metode (`tunai`, `qris`, `ewallet`, `debit`, `kredit`), kalkulasi kembalian tunai, Midtrans Snap Sandbox API + Demo Simulator, handler webhook SHA-512, dan pratinjau cetak struk thermal. |
| **Modul 7: Direktori Pelanggan** | Selesai | CRUD pelanggan penuh beserta ringkasan jumlah transaksi dan total belanja per pelanggan. |
| **Modul 8: Dashboard & Laporan Penjualan** | Selesai | Filter rentang tanggal, total omzet lunas (Tunai vs Non-Tunai), AOV, peringkat menu terlaris dengan estimasi margin kotor dari `resep`, serta ekspor CSV dan cetak PDF. |
| **Fase 5C: Cloud DB & Deployment Vercel** | Siap Konfigurasi | Konfigurasi `frontend/vercel.json`, `.env.example` di `frontend/` dan `backend/` sudah disiapkan untuk deployment ke cloud MySQL + PaaS/Vercel. |

---

## 3. Ringkasan CRUD & Endpoint API Backend (`backend/`)

Seluruh operasi berjalan di atas MySQL `pos_kafe` menggunakan blok transaksi ACID (`db_transaction()`):

- **Autentikasi & Keamanan (`backend/app/routes/auth.py`):**
  - `GET /api/auth/captcha` (penerbit tantangan CAPTCHA bertanda tangan JWT)
  - `POST /api/auth/login`, `GET /api/auth/me`, `GET /api/auth/throttle-status`, `POST /api/auth/reset-throttle`, `GET /api/auth/audit-logs`
- **Master Data CRUD (`backend/app/routes/master.py`):**
  - `meja`: `GET /api/meja`, `POST /api/meja`, `PUT /api/meja/<id>`, `PATCH /api/meja/<id>/status`, `DELETE /api/meja/<id>`
  - `kategori_menu`: `GET /api/kategori-menu`, `POST /api/kategori-menu`, `PUT /api/kategori-menu/<id>`, `DELETE /api/kategori-menu/<id>`
  - `menu` & `resep`: `GET /api/menu`, `POST /api/menu`, `PUT /api/menu/<id>`, `PATCH /api/menu/<id>/status`, `DELETE /api/menu/<id>`, `GET /api/resep`, `PUT /api/menu/<id>/resep`
  - `stok_bahan`: `GET /api/stok-bahan`, `POST /api/stok-bahan`, `PUT /api/stok-bahan/<id>`, `POST /api/stok-bahan/<id>/restock`, `DELETE /api/stok-bahan/<id>`
  - `pelanggan`: `GET /api/pelanggan`, `POST /api/pelanggan`, `PUT /api/pelanggan/<id>`, `DELETE /api/pelanggan/<id>`
  - `kasir`: `GET /api/kasir`, `POST /api/kasir`, `PUT /api/kasir/<id>`, `PATCH /api/kasir/<id>/status`, `PATCH /api/kasir/<id>/password`, `DELETE /api/kasir/<id>`
- **Pesanan & Laporan (`backend/app/routes/pesanan.py`, `backend/app/routes/reports.py`):**
  - `GET /api/pesanan`, `POST /api/pesanan/cash`, `PATCH /api/pesanan/<id>/status`, `DELETE /api/pesanan/<id>`
  - `GET /api/health`, `GET /api/bootstrap`, `POST /api/demo/reset`, `GET /api/reports/summary`

### Data Seed Awal di MySQL Laragon (`pos_kafe`)
Terverifikasi terisi di database:
- `kasir`: 2 akun (`kasir1` / `demo123`, `admin` / `admin123`, kata sandi terenkripsi `bcrypt`)
- `meja`: 8 meja (`M01` s.d. `M08`)
- `kategori_menu`: 4 kategori (*Espresso Based*, *Non-Coffee*, *Main Course*, *Pastry*)
- `menu`: 12 item menu (11 `tersedia`, 1 `habis`)
- `stok_bahan`: 10 bahan baku
- `resep`: 23 baris takaran bahan
- `pelanggan`: 3 profil pelanggan
- `pesanan`: 3 transaksi awal, `detail_pesanan`: 6 baris, `pembayaran`: 3 catatan, `login_audit_logs`: 1 entri

---

## 4. Konfigurasi Payment Gateway (Midtrans Sandbox & Demo)

Sistem mendukung dua mode yang dikendalikan dari `backend/.env`:

1. **Mode Sandbox Demo (`sandbox_demo`, aktif secara bawaan saat key kosong):**
   - `POST /api/payments/midtrans/create` menyimpan pesanan berstatus `draft` dan pembayaran `pending` beserta token demo (`snap-demo-...`) dan `external_id`.
   - Frontend membuka `MidtransSnapModal` yang menampilkan QR simulasi / nomor Virtual Account uji serta tombol **Simulasi Settlement (Lunas & Potong Stok MySQL)** dan **Simulasi Expire / Deny (Gagal, Stok Tetap)** melalui `POST /api/payments/midtrans/simulate`.
2. **Mode Live Midtrans Sandbox API (`midtrans_sandbox`):**
   - Isi kredensial dari Dashboard Midtrans Sandbox pada `backend/.env`:
     ```env
     MIDTRANS_IS_PRODUCTION=false
     MIDTRANS_SERVER_KEY=SB-Mid-server-xxxxxxxxxxxxxxxxxxxx
     MIDTRANS_CLIENT_KEY=SB-Mid-client-xxxxxxxxxxxxxxxxxxxx
     MIDTRANS_SNAP_API_URL=https://app.sandbox.midtrans.com/snap/v1/transactions
     MIDTRANS_SNAP_JS_URL=https://app.sandbox.midtrans.com/snap/snap.js
     ```
   - `POST /api/payments/midtrans/create` otomatis memanggil `https://app.sandbox.midtrans.com/snap/v1/transactions` dengan Basic Auth, menyimpan `snap_token` dan `payment_url` asli ke MySQL, lalu UI menyediakan tombol **Buka Snap Pop-up Midtrans** (`window.snap.pay`) maupun tautan **Halaman Bayar**.
   - `POST /api/payments/midtrans/webhook` memverifikasi signature SHA-512 (`order_id + status_code + gross_amount + MIDTRANS_SERVER_KEY`) sebelum memperbarui status `lunas`/`gagal` dan memotong stok bahan secara ACID.

---

## 5. Hasil Pengujian & Verifikasi

- **Uji End-to-End Backend (`backend/test_e2e.py` terhadap MySQL Laragon port 3307):** `PASS`
  - Verifikasi keamanan login (3x gagal memicu CAPTCHA, bypass ditolak `HTTP 400`, 5x gagal memicu blokir `HTTP 429`, reset throttle, login JWT `HTTP 200`).
  - Verifikasi full CRUD pada `meja`, `kategori_menu`, `stok_bahan`, `menu`, `resep`, `pelanggan`, dan `kasir`.
  - Verifikasi transaksi tunai + pemotongan stok otomatis + pembatalan (restorasi stok) + hapus pesanan.
  - Verifikasi alur Midtrans Sandbox (`create`, `simulate settlement` -> `lunas` + potong stok, `simulate expire` -> `gagal` + `batal` tanpa potong stok), laporan penjualan, dan `demo/reset`.
- **Probe HTTP Live Flask & Apache Laragon (`8080 -> 5000`):** `PASS` (`GET http://127.0.0.1:8080/` -> `200`, `GET http://127.0.0.1:8080/menu` -> `200`, `GET http://127.0.0.1:8080/api/payments/config` -> `200` melalui reverse proxy Apache ke Flask port `5000`).
- **Build Produksi Frontend (`npm run build`):** `PASS` (`tsc -b && vite build` keluar dengan kode `0`, menghasilkan `dist/index.html`, CSS `30.20 kB`, JS `299.74 kB`).

---

## 6. Cara Menjalankan Proyek Secara Lokal (Laragon Apache Port 8080)

1. **Nyalakan Laragon ("Start All")** sehingga **Apache** berjalan di port `8080` dan **MySQL** berjalan di port `3307` (`127.0.0.1`, user `root`, tanpa kata sandi).
2. **Jalankan Backend Flask (Terminal):**
   ```powershell
   cd d:\PROJECT_UAS_BASIS_DATA\backend
   .\.venv\Scripts\python.exe run.py
   ```
   Server API Flask aktif di `http://127.0.0.1:5000` dan otomatis diteruskan oleh Apache dari `http://localhost:8080/api`.
3. **Buka Aplikasi Web:**
   - Akses langsung lewat Apache Laragon di **`http://localhost:8080`** (menyajikan `frontend/dist` + reverse proxy `/api`).
   - Jika sedang mengembangkan UI secara live, Anda juga tetap bisa menjalankan `cd d:\PROJECT_UAS_BASIS_DATA\frontend; npm run dev` (`http://localhost:5173`, sudah terkonfigurasi proxy `/api` ke port `5000`).
   - Masuk menggunakan tombol **Isi Akun Kasir Demo** (`kasir1` / `demo123`) atau **Isi Akun Admin / Pemilik** (`admin` / `admin123`).
