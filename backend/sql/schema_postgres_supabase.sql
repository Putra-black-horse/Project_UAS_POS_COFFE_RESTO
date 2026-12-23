-- PostgreSQL/Supabase schema for POS Kafe & Restoran.
-- Run this in Supabase SQL Editor after creating the target project.

CREATE TABLE IF NOT EXISTS pelanggan (
  id_pelanggan BIGSERIAL PRIMARY KEY,
  nama VARCHAR(100) NOT NULL,
  no_telepon VARCHAR(20),
  email VARCHAR(100),
  alamat TEXT
);

CREATE TABLE IF NOT EXISTS kasir (
  id_kasir BIGSERIAL PRIMARY KEY,
  nama VARCHAR(100) NOT NULL,
  username VARCHAR(50) NOT NULL UNIQUE,
  password VARCHAR(255) NOT NULL,
  status VARCHAR(20),
  peran VARCHAR(20) NOT NULL DEFAULT 'kasir'
);

CREATE TABLE IF NOT EXISTS meja (
  id_meja BIGSERIAL PRIMARY KEY,
  nomor_meja VARCHAR(20) NOT NULL UNIQUE,
  kapasitas INTEGER,
  status VARCHAR(20)
);

CREATE TABLE IF NOT EXISTS kategori_menu (
  id_kategori BIGSERIAL PRIMARY KEY,
  nama_kategori VARCHAR(100) NOT NULL,
  deskripsi TEXT
);

CREATE TABLE IF NOT EXISTS stok_bahan (
  id_bahan BIGSERIAL PRIMARY KEY,
  nama_bahan VARCHAR(100) NOT NULL,
  satuan VARCHAR(30),
  jumlah_stok NUMERIC(12,2) NOT NULL DEFAULT 0,
  stok_minimum NUMERIC(12,2),
  harga_beli NUMERIC(12,2)
);

CREATE TABLE IF NOT EXISTS menu (
  id_menu BIGSERIAL PRIMARY KEY,
  id_kategori BIGINT NOT NULL REFERENCES kategori_menu(id_kategori),
  nama_menu VARCHAR(100) NOT NULL,
  harga NUMERIC(12,2) NOT NULL,
  deskripsi TEXT,
  status VARCHAR(20)
);

CREATE TABLE IF NOT EXISTS pesanan (
  id_pesanan BIGSERIAL PRIMARY KEY,
  kode_pesanan VARCHAR(30) NOT NULL UNIQUE,
  id_pelanggan BIGINT REFERENCES pelanggan(id_pelanggan),
  id_kasir BIGINT NOT NULL REFERENCES kasir(id_kasir),
  id_meja BIGINT REFERENCES meja(id_meja),
  tanggal TIMESTAMP,
  tipe VARCHAR(20),
  status VARCHAR(20),
  total NUMERIC(12,2),
  catatan TEXT,
  stok_dipotong BOOLEAN NOT NULL DEFAULT FALSE
);

CREATE TABLE IF NOT EXISTS detail_pesanan (
  id_detail BIGSERIAL PRIMARY KEY,
  id_pesanan BIGINT NOT NULL REFERENCES pesanan(id_pesanan) ON DELETE CASCADE,
  id_menu BIGINT NOT NULL REFERENCES menu(id_menu),
  qty INTEGER NOT NULL,
  harga_satuan NUMERIC(12,2) NOT NULL,
  subtotal NUMERIC(12,2),
  catatan VARCHAR(255)
);

CREATE TABLE IF NOT EXISTS pembayaran (
  id_pembayaran BIGSERIAL PRIMARY KEY,
  id_pesanan BIGINT NOT NULL REFERENCES pesanan(id_pesanan) ON DELETE CASCADE,
  metode VARCHAR(20),
  external_id VARCHAR(100),
  snap_token VARCHAR(255),
  payment_url VARCHAR(500),
  jumlah_bayar NUMERIC(12,2),
  kembalian NUMERIC(12,2),
  status VARCHAR(20),
  waktu_bayar TIMESTAMP
);

CREATE TABLE IF NOT EXISTS resep (
  id_resep BIGSERIAL PRIMARY KEY,
  id_menu BIGINT NOT NULL REFERENCES menu(id_menu) ON DELETE CASCADE,
  id_bahan BIGINT NOT NULL REFERENCES stok_bahan(id_bahan),
  takaran NUMERIC(12,2)
);

CREATE TABLE IF NOT EXISTS login_audit_logs (
  id BIGSERIAL PRIMARY KEY,
  timestamp TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  username VARCHAR(100) NOT NULL,
  ip_address VARCHAR(64) NOT NULL,
  user_agent VARCHAR(255) NOT NULL,
  status VARCHAR(40) NOT NULL,
  catatan VARCHAR(255) NOT NULL
);

CREATE TABLE IF NOT EXISTS login_rate_limits (
  throttle_key VARCHAR(128) PRIMARY KEY,
  failed_attempts INTEGER NOT NULL DEFAULT 0,
  last_failed_at TIMESTAMP,
  locked_until TIMESTAMP
);

CREATE INDEX IF NOT EXISTS idx_menu_kategori ON menu(id_kategori);
CREATE INDEX IF NOT EXISTS idx_pesanan_pelanggan ON pesanan(id_pelanggan);
CREATE INDEX IF NOT EXISTS idx_pesanan_kasir ON pesanan(id_kasir);
CREATE INDEX IF NOT EXISTS idx_pesanan_meja ON pesanan(id_meja);
CREATE INDEX IF NOT EXISTS idx_detail_pesanan ON detail_pesanan(id_pesanan);
CREATE INDEX IF NOT EXISTS idx_detail_menu ON detail_pesanan(id_menu);
CREATE INDEX IF NOT EXISTS idx_pembayaran_pesanan ON pembayaran(id_pesanan);
CREATE INDEX IF NOT EXISTS idx_resep_menu ON resep(id_menu);
CREATE INDEX IF NOT EXISTS idx_resep_bahan ON resep(id_bahan);
CREATE INDEX IF NOT EXISTS idx_audit_timestamp ON login_audit_logs(timestamp);
