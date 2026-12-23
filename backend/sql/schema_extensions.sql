-- Penyesuaian skema database pos_kafe sesuai PRD v1.1
-- Menambahkan kolom Midtrans pada pembayaran, peran kasir, flag pemotongan stok, serta tabel audit & rate-limit login.

USE pos_kafe;

ALTER TABLE pembayaran
  ADD COLUMN external_id VARCHAR(100) NULL COMMENT 'Transaction ID dari Midtrans' AFTER metode,
  ADD COLUMN snap_token  VARCHAR(255) NULL COMMENT 'Token sesi Snap Midtrans' AFTER external_id,
  ADD COLUMN payment_url VARCHAR(500) NULL COMMENT 'URL Snap Redirect Midtrans' AFTER snap_token;

ALTER TABLE kasir
  ADD COLUMN peran VARCHAR(20) NOT NULL DEFAULT 'kasir' COMMENT 'kasir | admin' AFTER status;

ALTER TABLE pesanan
  ADD COLUMN stok_dipotong TINYINT(1) NOT NULL DEFAULT 0 AFTER catatan;

CREATE TABLE IF NOT EXISTS login_audit_logs (
  id         INT          NOT NULL AUTO_INCREMENT,
  timestamp  DATETIME     NOT NULL DEFAULT CURRENT_TIMESTAMP,
  username   VARCHAR(100) NOT NULL,
  ip_address VARCHAR(64)  NOT NULL,
  user_agent VARCHAR(255) NOT NULL,
  status     VARCHAR(40)  NOT NULL,
  catatan    VARCHAR(255) NOT NULL,
  PRIMARY KEY (id),
  KEY idx_audit_timestamp (timestamp)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS login_rate_limits (
  throttle_key    VARCHAR(128) NOT NULL,
  failed_attempts INT          NOT NULL DEFAULT 0,
  last_failed_at  DATETIME     NULL,
  locked_until    DATETIME     NULL,
  PRIMARY KEY (throttle_key)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
