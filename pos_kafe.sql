-- Database POS — Sistem Manajemen Kafe & Restoran
-- Tipe data dan kolom mengikuti kode Mermaid ERD
-- Import: phpMyAdmin -> Import -> pilih file ini

CREATE DATABASE IF NOT EXISTS pos_kafe
  CHARACTER SET utf8mb4
  COLLATE utf8mb4_unicode_ci;

USE pos_kafe;

SET NAMES utf8mb4;
SET FOREIGN_KEY_CHECKS = 0;

DROP TABLE IF EXISTS resep;
DROP TABLE IF EXISTS pembayaran;
DROP TABLE IF EXISTS detail_pesanan;
DROP TABLE IF EXISTS pesanan;
DROP TABLE IF EXISTS menu;
DROP TABLE IF EXISTS stok_bahan;
DROP TABLE IF EXISTS kategori_menu;
DROP TABLE IF EXISTS meja;
DROP TABLE IF EXISTS kasir;
DROP TABLE IF EXISTS pelanggan;

SET FOREIGN_KEY_CHECKS = 1;

CREATE TABLE pelanggan (
  id_pelanggan INT          NOT NULL AUTO_INCREMENT,
  nama         VARCHAR(100) NOT NULL,
  no_telepon   VARCHAR(20)  NULL,
  email        VARCHAR(100) NULL,
  alamat       TEXT         NULL,
  PRIMARY KEY (id_pelanggan)
) ENGINE=InnoDB;

CREATE TABLE kasir (
  id_kasir INT          NOT NULL AUTO_INCREMENT,
  nama     VARCHAR(100) NOT NULL,
  username VARCHAR(50)  NOT NULL,
  password VARCHAR(255) NOT NULL,
  status   VARCHAR(20)  NULL COMMENT 'aktif | nonaktif',
  PRIMARY KEY (id_kasir),
  UNIQUE KEY uk_kasir_username (username)
) ENGINE=InnoDB;

CREATE TABLE meja (
  id_meja    INT          NOT NULL AUTO_INCREMENT,
  nomor_meja VARCHAR(20)  NOT NULL,
  kapasitas  INT          NULL,
  status     VARCHAR(20)  NULL COMMENT 'kosong | terisi | reservasi',
  PRIMARY KEY (id_meja),
  UNIQUE KEY uk_meja_nomor (nomor_meja)
) ENGINE=InnoDB;

CREATE TABLE kategori_menu (
  id_kategori   INT          NOT NULL AUTO_INCREMENT,
  nama_kategori VARCHAR(100) NOT NULL,
  deskripsi     TEXT         NULL,
  PRIMARY KEY (id_kategori)
) ENGINE=InnoDB;

CREATE TABLE stok_bahan (
  id_bahan      INT           NOT NULL AUTO_INCREMENT,
  nama_bahan    VARCHAR(100)  NOT NULL,
  satuan        VARCHAR(30)   NULL,
  jumlah_stok   DECIMAL(12,2) NOT NULL DEFAULT 0,
  stok_minimum  DECIMAL(12,2) NULL,
  harga_beli    DECIMAL(12,2) NULL,
  PRIMARY KEY (id_bahan)
) ENGINE=InnoDB;

CREATE TABLE menu (
  id_menu     INT           NOT NULL AUTO_INCREMENT,
  id_kategori INT           NOT NULL,
  nama_menu   VARCHAR(100)  NOT NULL,
  harga       DECIMAL(12,2) NOT NULL,
  deskripsi   TEXT          NULL,
  status      VARCHAR(20)   NULL COMMENT 'tersedia | habis',
  PRIMARY KEY (id_menu),
  KEY idx_menu_kategori (id_kategori),
  CONSTRAINT fk_menu_kategori
    FOREIGN KEY (id_kategori) REFERENCES kategori_menu (id_kategori)
) ENGINE=InnoDB;

CREATE TABLE pesanan (
  id_pesanan   INT           NOT NULL AUTO_INCREMENT,
  kode_pesanan VARCHAR(30)   NOT NULL,
  id_pelanggan INT           NULL COMMENT 'opsional, walk-in',
  id_kasir     INT           NOT NULL,
  id_meja      INT           NULL COMMENT 'opsional, takeaway',
  tanggal      DATETIME      NULL,
  tipe         VARCHAR(20)   NULL COMMENT 'dine_in | takeaway',
  status       VARCHAR(20)   NULL COMMENT 'draft | proses | selesai | batal',
  total        DECIMAL(12,2) NULL,
  catatan      TEXT          NULL,
  PRIMARY KEY (id_pesanan),
  UNIQUE KEY uk_pesanan_kode (kode_pesanan),
  KEY idx_pesanan_pelanggan (id_pelanggan),
  KEY idx_pesanan_kasir (id_kasir),
  KEY idx_pesanan_meja (id_meja),
  CONSTRAINT fk_pesanan_pelanggan
    FOREIGN KEY (id_pelanggan) REFERENCES pelanggan (id_pelanggan),
  CONSTRAINT fk_pesanan_kasir
    FOREIGN KEY (id_kasir) REFERENCES kasir (id_kasir),
  CONSTRAINT fk_pesanan_meja
    FOREIGN KEY (id_meja) REFERENCES meja (id_meja)
) ENGINE=InnoDB;

CREATE TABLE detail_pesanan (
  id_detail    INT           NOT NULL AUTO_INCREMENT,
  id_pesanan   INT           NOT NULL,
  id_menu      INT           NOT NULL,
  qty          INT           NOT NULL,
  harga_satuan DECIMAL(12,2) NOT NULL,
  subtotal     DECIMAL(12,2) NULL,
  catatan      VARCHAR(255)  NULL,
  PRIMARY KEY (id_detail),
  KEY idx_detail_pesanan (id_pesanan),
  KEY idx_detail_menu (id_menu),
  CONSTRAINT fk_detail_pesanan
    FOREIGN KEY (id_pesanan) REFERENCES pesanan (id_pesanan),
  CONSTRAINT fk_detail_menu
    FOREIGN KEY (id_menu) REFERENCES menu (id_menu)
) ENGINE=InnoDB;

CREATE TABLE pembayaran (
  id_pembayaran INT           NOT NULL AUTO_INCREMENT,
  id_pesanan    INT           NOT NULL,
  metode        VARCHAR(20)   NULL COMMENT 'tunai | qris | debit | kredit | ewallet',
  jumlah_bayar  DECIMAL(12,2) NULL,
  kembalian     DECIMAL(12,2) NULL,
  status        VARCHAR(20)   NULL COMMENT 'pending | lunas | gagal',
  waktu_bayar   DATETIME      NULL,
  PRIMARY KEY (id_pembayaran),
  KEY idx_pembayaran_pesanan (id_pesanan),
  CONSTRAINT fk_pembayaran_pesanan
    FOREIGN KEY (id_pesanan) REFERENCES pesanan (id_pesanan)
) ENGINE=InnoDB;

CREATE TABLE resep (
  id_resep INT           NOT NULL AUTO_INCREMENT,
  id_menu  INT           NOT NULL,
  id_bahan INT           NOT NULL,
  takaran  DECIMAL(12,2) NULL,
  PRIMARY KEY (id_resep),
  KEY idx_resep_menu (id_menu),
  KEY idx_resep_bahan (id_bahan),
  CONSTRAINT fk_resep_menu
    FOREIGN KEY (id_menu) REFERENCES menu (id_menu),
  CONSTRAINT fk_resep_bahan
    FOREIGN KEY (id_bahan) REFERENCES stok_bahan (id_bahan)
) ENGINE=InnoDB;
