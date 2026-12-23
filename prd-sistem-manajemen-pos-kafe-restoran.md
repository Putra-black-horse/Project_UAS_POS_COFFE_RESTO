# Product Requirements Document (PRD)

## Sistem Manajemen Point of Sale (POS) Kafe & Restoran (`pos_kafe`)

| Atribut Dokumen | Detail Spesifikasi |
| :--- | :--- |
| **Nama Produk** | Sistem Manajemen POS Kafe & Restoran |
| **Versi Dokumen** | v1.1 (Baseline MVP + Security Hardening, Midtrans Sandbox & Deployment) |
| **Database Utama** | MySQL (`pos_kafe`) |
| **Stack Teknologi** | React.js, Tailwind CSS, Python (FastAPI/Flask), MySQL, Midtrans Snap API, Vercel |
| **Aset & Komponen UI** | Tabler Icons (`@tabler/icons-react`), 21st.dev Components |
| **Arah Gaya UI/UX** | *Hand-Drawn* / *Artisanal Café Sketch Aesthetic* |
| **Target Pengguna** | Kasir (Front-of-House), Pemilik / Manajer Kafe (Back-Office), Penguji Demo |

> **Catatan Klarifikasi Skema:** Seluruh rancangan teknis dan fungsional pada dokumen ini mengacu pada skema database **`pos_kafe.sql`** dan diagram **`ERD_UAS_POS.drawio.jpg`** yang berfokus pada operasional kafe dan restoran.

---

## 1. Ringkasan Eksekutif & Tujuan Produk

### 1.1 Latar Belakang

Operasional harian pada coffee shop dan restoran menuntut kecepatan pencatatan pesanan, ketepatan perhitungan transaksi, visibilitas ketersediaan meja, serta kontrol penggunaan bahan baku di balik bar/dapur. Pencatatan manual atau sistem yang tidak terhubung dengan takaran bahan baku sering memicu selisih kas, kehabisan stok mendadak saat jam sibuk, serta kesulitan menyusun laporan penjualan harian.

### 1.2 Visi & Tujuan Utama

* **Mempercepat Transaksi Kasir:** Menyederhanakan input pesanan *dine-in* maupun *takeaway* beserta pencatatan kustomisasi item dan proses *checkout* multi-metode pembayaran (tunai maupun gateway digital).
* **Integrasi Menu & Stok Bahan Otomatis:** Menghubungkan setiap item menu dengan komposisi takaran bahan baku (`resep`) sehingga stok bahan berkurang secara akurat setiap kali pesanan diproses.
* **Minimasi Kesalahan Pencatatan:** Mengotomatiskan kalkulasi subtotal, total tagihan, kembalian tunai, dan pembaruan status meja secara *real-time*.
* **Keamanan Autentikasi & Demo Publik Siap Pakai:** Melindungi akses kasir dari serangan otomatis (*Brute Force* & *Credential Stuffing*) serta menyediakan demo web interaktif di Vercel yang terintegrasi dengan simulasi pembayaran Midtrans Sandbox.

### 1.3 Persona Pengguna

* **Kasir (`kasir`):** Bertugas membuka sesi kasir, mencatat pesanan pelanggan (*dine-in* / *takeaway*), mengelola status meja, memproses pembayaran tunai maupun digital, serta mencetak/mengirim struk.
* **Pemilik / Admin Kafe:** Bertugas mengelola katalog menu, mengatur harga dan resep takaran bahan, memantau stok masuk/minimum, mengelola akun kasir, serta mengevaluasi laporan pendapatan.
* **Penguji / Pengunjung Demo Web:** Mengakses versi live web di Vercel untuk menguji alur kasir, pemotongan stok otomatis, simulasi pembayaran Midtrans, serta uji keamanan login.

---

## 2. Arsitektur Teknologi & Panduan Desain UI/UX (*Hand-Drawn*)

### 2.1 Arsitektur Sistem

* **Frontend (React.js + Tailwind CSS):** Single Page Application (SPA) responsif yang dioptimalkan untuk layar tablet POS (10–13 inci) dan desktop kasir. Mengelola keranjang pesanan (*cart state*), filter kategori cepat, kalkulasi kembalian instan, dan antarmuka *Midtrans Snap Pop-up*.
* **Backend API (Python — FastAPI / Flask):** Menyediakan RESTful API terstruktur dengan autentikasi berbasis token (JWT), *rate limiting* & verifikasi CAPTCHA pada login, webhook handler Midtrans, serta kontrol transaksi database ACID (*Atomicity, Consistency, Isolation, Durability*).
* **Database (MySQL — `pos_kafe`):** Menggunakan *storage engine* `InnoDB` dengan *charset* `utf8mb4_unicode_ci` untuk menjamin integritas referensial antar 10 tabel operasional.

### 2.2 Sistem Visual UI/UX (*Hand-Drawn Café Style*)

Untuk menghadirkan nuansa hangat, personal, dan autentik khas buku menu coffee shop tanpa mengorbankan kecepatan operasional kasir, antarmuka dirancang dengan prinsip berikut:

* **Palet Warna (*Warm Paper & Espresso*):**
  * *Background Utama:* `#FAF7F2` (*Warm Sketch Paper*) dan `#F3EDE2` untuk area panel keranjang.
  * *Garis & Teks Utama:* `#292524` (*Espresso Charcoal*) untuk teks dan *outline* sketsa.
  * *Aksen Utama:* `#C2410C` (*Terracotta Roast*) atau `#D97706` (*Caramel Amber*) untuk tombol aksi utama (`Bayar`, `Buat Pesanan`).
  * *Status Semantik:* Hijau Matcha (`#15803D` / bg `#DCFCE7`) untuk status `tersedia`, `kosong`, `lunas`; Kuning Madu (`#B45309` / bg `#FEF3C7`) untuk `proses`, `reservasi`, dan peringatan stok minimum; Merah Berry (`#B91C1C` / bg `#FEE2E2`) untuk `habis`, `terisi`, `batal`, `gagal`.
* **Tipografi:**
  * *Heading & Nama Kategori:* Font bergaya tulisan tangan yang rapi dan mudah dibaca (seperti *Patrick Hand* atau *Architects Daughter*) untuk memperkuat identitas *hand-drawn*.
  * *Angka Harga, Kode Pesanan & Tabel:* Font sans-serif geometris yang presisi (seperti *Plus Jakarta Sans*) dengan `tabular-nums` agar deretan nominal rupiah sejajar vertikal.
* **Komponen & Ikonografi (Tailwind + 21st.dev + Tabler Icons):**
  * **Garis & Bayangan Sketsa:** Menggunakan utilitas Tailwind dengan border tegas (`border-2 border-stone-800`), sudut organik asimetris (`rounded-[16px_4px_18px_6px]`), serta *hard offset shadow* (`shadow-[3px_3px_0px_#292524]`) yang memendek saat tombol ditekan (`active:translate-x-[2px] active:translate-y-[2px]`).
  * **21st.dev Components:** Memanfaatkan komponen interaktif siap pakai (seperti *animated tab switcher* kategori menu, *command search modal* pelanggan/menu, *drawer/dialog checkout*, serta *Demo Walkthrough Drawer*) yang dikustomisasi dengan tema *hand-drawn border*.
  * **Tabler Icons:** Menggunakan ikon garis (`stroke={1.85}`) untuk elemen navigasi dan indikator visual (contoh: `IconCoffee`, `IconToolsKitchen2`, `IconArmchair`, `IconReceipt`, `IconPackages`, `IconQrcode`, `IconCash`, `IconChartBar`, `IconShieldLock`, `IconSparkles`).

---

## 3. Alur Operasional Utama (*End-to-End User Flow*)

1. **Login Kasir & Proteksi Keamanan:** Kasir masuk menggunakan `username` dan `password` (atau tombol isi otomatis pada mode demo). Sistem memvalidasi *rate limit*, verifikasi CAPTCHA (jika dipicu), dan memastikan `kasir.status = 'aktif'`.
2. **Pemilihan Tipe Layanan & Meja:**
   * Jika memilih **`dine_in`**, kasir memilih nomor meja dengan status `kosong` (atau `reservasi`), dan sistem mengubah status `meja` menjadi `terisi`.
   * Jika memilih **`takeaway`**, kolom `id_meja` dikosongkan (`NULL`).
   * Kasir dapat memilih data `pelanggan` terdaftar atau melewatinya (`id_pelanggan = NULL`) untuk pelanggan *walk-in*.
3. **Input Pesanan & Kustomisasi:** Kasir memilih item dari daftar `menu` berstatus `tersedia`, menentukan `qty`, dan menambahkan `catatan` khusus per item (mis. *"less sugar"*, *"extra hot"*). Sistem menghasilkan `kode_pesanan` unik dan menyimpan item ke `detail_pesanan`.
4. **Proses Pembayaran (`checkout`):**
   * **Pembayaran Tunai (`tunai`):** Kasir memasukkan `jumlah_bayar`, sistem menghitung `kembalian = jumlah_bayar - total`, mencatat status `lunas`, dan langsung memproses pesanan.
   * **Pembayaran Digital (`qris`, `ewallet`, `debit`, `kredit` via Midtrans Sandbox):** Sistem membuat sesi transaksi di Midtrans Snap (`status = 'pending'`), menampilkan *Snap Pop-up* untuk simulasi pembayaran, dan menunggu konfirmasi *webhook* untuk mengubah status menjadi `lunas`.
5. **Pemotongan Stok Otomatis Berbasis Resep:** Setelah status pembayaran dikonfirmasi `lunas`, sistem membaca seluruh baris `resep` untuk setiap `id_menu` dalam `detail_pesanan`, lalu mengurangi `stok_bahan.jumlah_stok` sebesar `takaran × qty`.
6. **Penyelesaian Pesanan:** Setelah pesanan disajikan/diambil, kasir menandai status `pesanan` menjadi `selesai` dan (jika `dine_in`) mengembalikan status `meja` menjadi `kosong`.

---

## 4. Spesifikasi Kebutuhan Fungsional

### Modul 1: Autentikasi, Manajemen Kasir & Keamanan Login (`kasir`)

* **FR-1.1 Login & Sesi:** Kasir melakukan autentikasi menggunakan `username` (unik) dan `password` terenkripsi (*hashed* dengan `bcrypt`/`argon2`). Akun dengan `status = 'nonaktif'` ditolak masuk ke sistem.
* **FR-1.2 Manajemen Akun Kasir:** Admin dapat menambah kasir baru, mengubah kata sandi, dan mengaktifkan/menonaktifkan status akun kasir tanpa menghapus riwayat transaksi lama.
* **FR-1.3 Pembatasan Percobaan Login (*Rate Limiting & Lockout*):**
  * Sistem membatasi maksimal **5 kali percobaan login gagal** dalam jendela waktu **5 menit** per kombinasi alamat IP dan `username`.
  * Jika batas terlampaui, akses login dikunci sementara (*cooldown*) selama **15 menit** dan API mengembalikan status HTTP `429 Too Many Requests` beserta sisa waktu tunggu.
  * Percobaan login yang berhasil akan me-reset penghitung kegagalan menjadi `0`.
* **FR-1.4 Integrasi CAPTCHA Adaptif:**
  * Setelah **3 kali percobaan login gagal** berturut-turut, antarmuka login wajib menampilkan komponen verifikasi CAPTCHA (Google reCAPTCHA v2/v3 atau Cloudflare Turnstile) di dalam kartu bergaya *hand-drawn* (`IconShieldLock`).
  * Token CAPTCHA diverifikasi di sisi server Python sebelum memvalidasi `password` hash pada tabel `kasir`.
* **FR-1.5 Pencegahan User Enumeration & Audit Log:**
  * Pesan error login diseragamkan (*"Username atau kata sandi tidak valid"*) agar tidak membocorkan keberadaan akun.
  * Setiap upaya login dicatat dalam log keamanan (timestamp, `username`, IP, *User-Agent*, status).

### Modul 2: Point of Sale (POS) & Pemrosesan Pesanan (`pesanan`, `detail_pesanan`)

* **FR-2.1 Pembuatan Kode Pesanan Otomatis:** Setiap pesanan baru menghasilkan `kode_pesanan` unik otomatis (contoh format: `ORD-20261215-001`) beserta pencatatan `tanggal` transaksi dan `id_kasir` yang bertugas.
* **FR-2.2 Dukungan Multi-Tipe Pesanan:** Mendukung mode `dine_in` (terhubung ke `id_meja`) dan `takeaway` (`id_meja` opsional/`NULL`), serta opsi `id_pelanggan` untuk pelanggan *member* atau *walk-in*.
* **FR-2.3 Keranjang & Catatan Item:** Mendukung penambahan/pengurangan `qty`, penyimpanan `harga_satuan` saat transaksi terjadi (mengunci harga historis), kalkulasi `subtotal` per baris, `catatan` per item (hingga 255 karakter), serta `catatan` umum pesanan.
* **FR-2.4 Siklus Status Pesanan:** Mengelola transisi status pesanan secara terstruktur: `draft` $\rightarrow$ `proses` $\rightarrow$ `selesai` atau `batal`. Pembatalan pesanan (`batal`) yang sudah memotong stok wajib mengembalikan jumlah stok bahan terkait.

### Modul 3: Manajemen Meja (`meja`)

* **FR-3.1 Peta Status Meja Visual:** Menampilkan seluruh daftar meja (`nomor_meja` unik dan `kapasitas` kursi) dalam kartu sketsa dengan kode warna sesuai `status`: `kosong`, `terisi`, atau `reservasi`.
* **FR-3.2 Pembaruan Status Otomatis & Manual:** Status meja otomatis berubah menjadi `terisi` saat pesanan `dine_in` dibuat, kembali `kosong` saat pesanan `selesai` atau `batal`, dan dapat diatur manual ke `reservasi` oleh kasir.

### Modul 4: Manajemen Menu, Kategori & Resep (`kategori_menu`, `menu`, `resep`)

* **FR-4.1 Pengelompokan Kategori:** Admin dapat mengelola `kategori_menu` (`nama_kategori` dan `deskripsi`, seperti *Espresso Based*, *Non-Coffee*, *Main Course*, *Pastry*) untuk mempermudah filter cepat di layar POS.
* **FR-4.2 Katalog Menu:** Admin dapat menambah, mengubah, dan mengatur ketersediaan `menu` (`nama_menu`, `harga`, `deskripsi`, serta `status`: `tersedia` atau `habis`). Menu berstatus `habis` tetap terlihat di layar kasir dengan stempel sketsa *"Habis"* dan tidak dapat ditambahkan ke keranjang.
* **FR-4.3 Konfigurasi Resep / Takaran Bahan (`resep`):** Setiap item `menu` dapat dipetakan ke satu atau lebih `stok_bahan` beserta nilai `takaran` per porsi (misalnya: 1 *Caffe Latte* = `18.00` gram biji kopi + `150.00` ml susu segar).

### Modul 5: Pemantauan Inventori & Stok Bahan (`stok_bahan`)

* **FR-5.1 Master Bahan Baku:** Mencatat `nama_bahan`, `satuan` (gram, ml, pcs, kg), `jumlah_stok`, `stok_minimum`, dan `harga_beli`.
* **FR-5.2 Pemotongan Stok Otomatis:** Setiap kali item menu terjual dalam transaksi yang berstatus `lunas`, sistem mengurangi `jumlah_stok` berdasarkan data pada tabel `resep`.
* **FR-5.3 Peringatan Stok Menipis (*Low-Stock Alert*):** Menampilkan lencana peringatan di dashboard apabila `jumlah_stok <= stok_minimum`, serta fitur *restock* (penambahan stok masuk) oleh admin.

### Modul 6: Pembayaran, Struk & Integrasi Midtrans Sandbox (`pembayaran`)

* **FR-6.1 Multi-Metode Pembayaran:** Mendukung pencatatan metode `tunai`, `qris`, `debit`, `kredit`, dan `ewallet` pada setiap `id_pesanan`.
* **FR-6.2 Kalkulasi Tunai & Status Pelunasan:** Menghitung nominal `kembalian` secara otomatis (`jumlah_bayar - pesanan.total`), memvalidasi bahwa `jumlah_bayar >= total`, serta mencatat `status` (`pending`, `lunas`, `gagal`) dan `waktu_bayar`.
* **FR-6.3 Integrasi Midtrans Snap (Sandbox Demo):**
  * Endpoint `/api/payments/midtrans/create` memanggil Midtrans Snap API (`https://app.sandbox.midtrans.com`) menggunakan `pesanan.kode_pesanan` sebagai `order_id` dan `pesanan.total` sebagai `gross_amount`, lalu menyimpan catatan awal dengan `status = 'pending'`.
  * Frontend menampilkan *Midtrans Snap Pop-up* di dalam modal bergaya sketsa serta menyediakan akses cepat ke **Midtrans Sandbox Payment Simulator** untuk menguji skenario pembayaran berhasil maupun kedaluwarsa.
* **FR-6.4 Webhook Notification Handler (`/api/payments/midtrans/webhook`):**
  * Backend menerima notifikasi status secara asinkron dari Midtrans dan memvalidasi signature SHA-512 (`order_id + status_code + gross_amount + ServerKey`).
  * Status `settlement` / `capture` memperbarui `pembayaran.status` menjadi `'lunas'`, mengisi `waktu_bayar`, mengubah `pesanan.status` menjadi `'proses'`, dan memotong `stok_bahan`.
  * Status `deny` / `expire` / `cancel` memperbarui `pembayaran.status` menjadi `'gagal'` tanpa memotong stok.
* **FR-6.5 Cetak & Pratinjau Struk:** Menampilkan pratinjau struk bergaya *hand-drawn receipt* yang memuat `kode_pesanan`, nama kasir, rincian item, total, metode bayar, dan kembalian untuk dicetak via printer thermal.

### Modul 7: Manajemen Pelanggan (`pelanggan`)

* **FR-7.1 Buku Direktori Pelanggan:** Menyimpan data `nama`, `no_telepon`, `email`, dan `alamat` pelanggan untuk kebutuhan pesanan *delivery/takeaway* berulang maupun riwayat transaksi pelanggan tetap.

### Modul 8: Dashboard & Laporan Penjualan

* **FR-8.1 Ringkasan Harian:** Menampilkan total omzet hari ini, jumlah transaksi `selesai`, rata-rata nilai pesanan (*Average Order Value*), dan rincian pemasukan per metode pembayaran (`tunai` vs non-tunai).
* **FR-8.2 Laporan Penjualan & Menu Terlaris:** Filter laporan berdasarkan rentang `tanggal` (`pesanan.tanggal`) untuk melihat peringkat menu paling laris (`SUM(detail_pesanan.qty)`), estimasi margin kotor (membandingkan `menu.harga` dengan akumulasi `resep.takaran × stok_bahan.harga_beli`), serta ekspor laporan ke CSV/PDF.

---

## 5. Arsitektur & Skema Database (`pos_kafe`)

Sistem menggunakan database relasional MySQL bernama `pos_kafe` yang terdiri dari **10 tabel utama**:

| No | Nama Tabel | Primary Key & Unique | Foreign Key | Peran dalam Sistem |
| :--- | :--- | :--- | :--- | :--- |
| 1 | `pelanggan` | `id_pelanggan` (PK) | — | Menyimpan profil pelanggan terdaftar (opsional saat transaksi). |
| 2 | `kasir` | `id_kasir` (PK), `username` (UK) | — | Menyimpan kredensial dan status aktif petugas kasir. |
| 3 | `meja` | `id_meja` (PK), `nomor_meja` (UK) | — | Mengelola nomor meja, kapasitas, dan ketersediaan real-time. |
| 4 | `kategori_menu` | `id_kategori` (PK) | — | Mengelompokkan produk makanan dan minuman. |
| 5 | `stok_bahan` | `id_bahan` (PK) | — | Menyimpan saldo bahan baku, batas minimum, dan harga beli. |
| 6 | `menu` | `id_menu` (PK) | `id_kategori` | Menyimpan daftar produk jual, harga, deskripsi, dan status stok. |
| 7 | `pesanan` | `id_pesanan` (PK), `kode_pesanan` (UK) | `id_pelanggan`, `id_kasir`, `id_meja` | Header transaksi utama yang mencatat tipe, status, dan total tagihan. |
| 8 | `detail_pesanan` | `id_detail` (PK) | `id_pesanan`, `id_menu` | Rincian item per pesanan beserta kuantitas, harga satuan, dan subtotal. |
| 9 | `pembayaran` | `id_pembayaran` (PK) | `id_pesanan` | Mencatat metode pembayaran, nominal bayar, kembalian, dan waktu lunas. |
| 10 | `resep` | `id_resep` (PK) | `id_menu`, `id_bahan` | Tabel penghubung komposisi takaran bahan untuk setiap menu. |

### Penyesuaian Skema untuk Pelacakan Payment Gateway

Untuk menyimpan referensi unik dari Midtrans Sandbox tanpa mengganggu struktur dasar `pos_kafe.sql`, tabel `pembayaran` diperluas dengan kolom opsional berikut:

```sql
ALTER TABLE pembayaran
  ADD COLUMN external_id VARCHAR(100) NULL COMMENT 'Transaction ID dari Midtrans' AFTER metode,
  ADD COLUMN snap_token  VARCHAR(255) NULL COMMENT 'Token sesi Snap Midtrans' AFTER external_id;
```

---

## 6. Rencana Pengujian Keamanan Autentikasi (*Security QA Plan*)

Pengujian keamanan login dilakukan sebelum rilis produksi untuk memverifikasi efektivitas mitigasi serangan otomatis:

| Skenario Pengujian | Metode / Alat Uji | Hasil yang Diharapkan |
| :--- | :--- | :--- |
| **Brute Force Attack (10x Request/Detik)** | Skrip Python / Burp Suite Intruder pada `/api/auth/login` | Request ke-4 memicu validasi CAPTCHA; request ke-6 diblokir HTTP `429 Too Many Requests` selama 15 menit. |
| **Credential Stuffing Multi-Akun** | Pengujian daftar kombinasi kredensial acak dari satu IP | *IP-based rate limiter* memblokir trafik massal sebelum menyentuh kueri verifikasi password database. |
| **Bypass CAPTCHA di Sisi Klien** | Mengirim payload JSON langsung ke API tanpa token CAPTCHA | Backend menolak request dengan status HTTP `400 Bad Request` (*CAPTCHA verification required*). |
| **User Enumeration Check** | Membandingkan respons `username` tidak terdaftar vs password salah | Keduanya mengembalikan pesan dan waktu respons identik tanpa membocorkan status akun. |

---

## 7. Arsitektur Deployment Vercel & Demo Web Publik

### 7.1 Konfigurasi Deployment

* **Frontend (Vercel CI/CD):** Repositori React.js + Tailwind CSS terhubung ke **Vercel** dengan build otomatis pada branch `main`. Environment variables mencakup `VITE_API_BASE_URL`, `VITE_MIDTRANS_CLIENT_KEY`, dan `VITE_CAPTCHA_SITE_KEY`.
* **Backend Python & Database MySQL Cloud:** API Python di-deploy menggunakan *Vercel Python Serverless Functions* (`/api/*`) atau layanan PaaS (Railway/Render) yang terhubung ke database MySQL terkelola (Aiven / Railway MySQL / TiDB Cloud) dengan kebijakan CORS yang dikunci ke domain produksi Vercel (`https://<nama-proyek>.vercel.app`).

### 7.2 Fitur Khusus Demo Web (*Live Showcase*)

* **Akses Instan 1-Klik (*Demo Credential Autofill*):** Halaman login dilengkapi kartu *"Mode Demo"* dengan tombol **Isi Akun Kasir Demo** (`IconSparkles`) agar penguji dapat langsung masuk tanpa registrasi manual.
* **Database Seeding & Reset Harian:** Database demo diisi otomatis dengan data awal realistis (2 akun `kasir`, 8 `meja`, 4 `kategori_menu`, 12 `menu`, 10 `stok_bahan`, dan tabel `resep`) serta mekanisme reset otomatis harian agar kondisi stok dan meja tetap bersih.
* **Panduan Interaktif (*Demo Walkthrough Drawer*):** Laci panduan menggunakan komponen 21st.dev di sudut layar untuk memandu pengunjung mencoba: (1) uji keamanan login (rate limit & CAPTCHA), (2) transaksi *dine-in* dengan pemotongan stok otomatis, dan (3) simulasi pembayaran QRIS/VA melalui Midtrans Sandbox.

---

## 8. Kebutuhan Non-Fungsional

* **Performa & Responsivitas UI:** Interaksi penambahan item ke keranjang dan perpindahan kategori menu di React harus merespons dalam waktu **< 100 ms** tanpa memuat ulang halaman.
* **Integritas Transaksi (ACID):** Proses konfirmasi pembayaran (`pembayaran`), pembaruan status `pesanan`, perubahan status `meja`, dan pemotongan `stok_bahan` wajib dibungkus dalam satu blok transaksi database (`BEGIN ... COMMIT / ROLLBACK`) di backend Python.
* **Keamanan Aplikasi:** Password pada `kasir.password` di-*hash* menggunakan `bcrypt`/`argon2`, seluruh kueri database menggunakan *parameterized queries* untuk mencegah *SQL Injection*, dan webhook Midtrans diverifikasi melalui signature SHA-512.
* **Kesesuaian Perangkat:** Mendukung layar tablet landscape (`1024×768` ke atas) untuk operasional kasir dan layar desktop (`1366×768` ke atas) untuk dashboard laporan pemilik usaha.

---

## 9. Roadmap Pengembangan Bertahap

* **Fase 1 — Fondasi & Master Data:** Setup database MySQL `pos_kafe`, struktur API Python + autentikasi `kasir`, serta halaman manajemen `kategori_menu`, `menu`, `meja`, dan `pelanggan` dengan komponen dasar *hand-drawn* Tailwind + Tabler Icons.
* **Fase 2 — Layar Kasir POS & Pembayaran Tunai:** Implementasi antarmuka transaksi utama (*split-screen* katalog menu dan keranjang pesanan), integrasi pilihan meja (`dine_in`/`takeaway`), pembayaran tunai, serta pratinjau struk.
* **Fase 3 — Manajemen Resep & Otomatisasi Stok:** Implementasi modul `stok_bahan` dan pemetaan `resep` per menu, logika pemotongan stok otomatis saat transaksi lunas, serta notifikasi *low-stock*.
* **Fase 4 — Dashboard Analitik & Laporan:** Pembangunan halaman ringkasan pendapatan harian, grafik menu terlaris, kalkulasi estimasi HPP dari `resep`, dan ekspor laporan penjualan.
* **Fase 5 — Security Hardening, Midtrans Sandbox & Deployment Vercel:**
  * *5A:* Implementasi *rate limiting*, *lockout*, dan CAPTCHA pada endpoint login Python, dilanjutkan uji simulasi *Brute Force* dan *Credential Stuffing*.
  * *5B:* Integrasi Midtrans Snap Sandbox dan webhook handler untuk pembayaran digital.
  * *5C:* Setup MySQL cloud + *seeding* data demo, deployment aplikasi ke Vercel, dan verifikasi alur *end-to-end* pada URL demo publik.