# POS Kafe & Restoran

Aplikasi POS berbasis React/Vite dan Flask/MySQL/PostgreSQL.

## Menjalankan lokal

### Database
Siapkan database `pos_kafe` dan impor `pos_kafe.sql` menggunakan Laragon/MySQL.

### Backend

```powershell
cd backend
py -m venv .venv
& ".\.venv\Scripts\python.exe" -m pip install -r requirements.txt
Copy-Item .env.example .env
& ".\.venv\Scripts\python.exe" run.py
```

Sesuaikan nilai database di `backend/.env`. Backend lokal tersedia di `http://127.0.0.1:5000`.

### Frontend

```powershell
cd frontend
npm install
npm run dev
```

Untuk development lokal, frontend memproxy `/api` ke backend melalui `vite.config.ts`.

## Hak akses akun

Di menu **Akun & Keamanan**, admin/pemilik dapat mengelola akun kasir dan melihat log audit.
Kasir hanya dapat mengubah kata sandi akunnya sendiri. Pembatasan ini diterapkan di backend,
bukan hanya dengan menyembunyikan kontrol di frontend.

## Deploy ke Vercel

Deploy backend dan frontend sebagai **dua project Vercel terpisah** dari repository yang sama.

### 1. Project backend

- Import repository ke Vercel.
- Set **Root Directory** ke `backend`.
- Framework/Runtime: biarkan deteksi Python; file `api/index.py` adalah entrypoint.
- Jangan commit `backend/.env`.

Environment variable minimal:

| Variable | Nilai |
|---|---|
| `DB_DRIVER` | `postgres` atau `mysql` |
| `DATABASE_URL` | URL database cloud (wajib saat `DB_DRIVER=postgres`) |
| `SECRET_KEY` | string acak panjang untuk JWT/session |
| `CORS_ORIGINS` | URL frontend Vercel, dipisahkan koma |
| `FLASK_ENV` | `production` |

Untuk MySQL cloud, set `DB_HOST`, `DB_PORT`, `DB_USER`, `DB_PASSWORD`, dan `DB_NAME`; pastikan database dapat diakses dari Vercel.

Backend WSGI tidak menjalankan migrasi otomatis pada deployment Vercel karena `api/index.py` memakai `SKIP_DB_INIT=1`. Inisialisasi/schema database cloud harus dilakukan sebelum aplikasi dipakai (impor SQL atau jalankan proses inisialisasi yang terhubung ke database cloud).

Setelah backend berhasil:

```text
https://BACKEND-PROJECT.vercel.app/api/payments/config
```

endpoint tersebut harus membalas JSON (bukan 404/500).

### 2. Project frontend

- Import repository yang sama ke Vercel.
- Set **Root Directory** ke `frontend`.
- Framework preset: Vite.
- Build command: `npm run build`.
- Output directory: `dist`.

Environment variable wajib:

| Variable | Nilai |
|---|---|
| `VITE_API_BASE_URL` | `https://BACKEND-PROJECT.vercel.app/api` |

Lakukan redeploy setelah mengubah environment variable frontend.

### 3. CORS dan domain

Set `CORS_ORIGINS` pada project backend ke domain frontend yang final, misalnya:

```text
https://nama-aplikasi.vercel.app
```

Beberapa domain preview berbeda dapat ditambah dipisahkan koma. Pada deployment Vercel, origin `https://*.vercel.app` juga diterima sebagai regex otomatis. Untuk keamanan di production sebaiknya tetap set domain final secara eksplisit.

### 4. Pembayaran

Pembayaran dicatat langsung sebagai transaksi CRUD di database. Kasir dapat memilih Tunai,
QRIS, E-Wallet, Debit, atau Kredit. Pembayaran non-tunai dicatat lunas sebesar total pesanan;
Tunai tetap memvalidasi jumlah uang dan menghitung kembalian. Gateway eksternal tidak digunakan
oleh alur checkout.

## Catatan repository

Jangan commit virtual environment, `node_modules`, `.env`, atau hasil build. Dependency diinstal dari `requirements.txt` dan `package.json`. Contoh konfigurasi tersedia di `backend/.env.example` dan `frontend/.env.example`.
