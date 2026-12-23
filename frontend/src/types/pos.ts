export type StatusKasir = 'aktif' | 'nonaktif';
export type PeranKasir = 'kasir' | 'admin';
export type StatusMeja = 'kosong' | 'terisi' | 'reservasi';
export type StatusMenu = 'tersedia' | 'habis';
export type TipePesanan = 'dine_in' | 'takeaway';
export type StatusPesanan = 'draft' | 'proses' | 'selesai' | 'batal';
export type MetodePembayaran = 'tunai' | 'qris' | 'debit' | 'kredit' | 'ewallet';
export type StatusPembayaran = 'pending' | 'lunas' | 'gagal';

export interface Pelanggan {
  id_pelanggan: number;
  nama: string;
  no_telepon: string | null;
  email: string | null;
  alamat: string | null;
}

export interface Kasir {
  id_kasir: number;
  nama: string;
  username: string;
  password?: string;
  status: StatusKasir;
  peran: PeranKasir;
}

export interface Meja {
  id_meja: number;
  nomor_meja: string;
  kapasitas: number;
  status: StatusMeja;
}

export interface KategoriMenu {
  id_kategori: number;
  nama_kategori: string;
  deskripsi: string | null;
}

export interface StokBahan {
  id_bahan: number;
  nama_bahan: string;
  satuan: string;
  jumlah_stok: number;
  stok_minimum: number;
  harga_beli: number;
}

export interface MenuItem {
  id_menu: number;
  id_kategori: number;
  nama_menu: string;
  harga: number;
  deskripsi: string | null;
  status: StatusMenu;
}

export interface Pesanan {
  id_pesanan: number;
  kode_pesanan: string;
  id_pelanggan: number | null;
  id_kasir: number;
  id_meja: number | null;
  tanggal: string; // ISO string YYYY-MM-DDTHH:mm:ss
  tipe: TipePesanan;
  status: StatusPesanan;
  total: number;
  catatan: string | null;
  stok_dipotong?: boolean;
}

export interface DetailPesanan {
  id_detail: number;
  id_pesanan: number;
  id_menu: number;
  qty: number;
  harga_satuan: number;
  subtotal: number;
  catatan: string | null;
}

export interface Pembayaran {
  id_pembayaran: number;
  id_pesanan: number;
  metode: MetodePembayaran;
  external_id: string | null;
  snap_token: string | null;
  payment_url?: string | null;
  jumlah_bayar: number;
  kembalian: number;
  status: StatusPembayaran;
  waktu_bayar: string | null;
}

export interface PaymentGatewayConfig {
  mode: 'midtrans_sandbox' | 'sandbox_demo';
  is_live_sandbox_configured: boolean;
  client_key: string;
  snap_js_url: string;
  snap_api_url: string;
}

export interface CaptchaChallenge {
  a: number;
  b: number;
  challenge_token: string;
}

export interface Resep {
  id_resep: number;
  id_menu: number;
  id_bahan: number;
  takaran: number;
}

export interface CartItem {
  menu: MenuItem;
  qty: number;
  catatan: string;
}

export interface LoginAuditEntry {
  id: number;
  timestamp: string;
  username: string;
  ip_address: string;
  user_agent: string;
  status: 'berhasil' | 'gagal_kredensial' | 'captcha_gagal' | 'diblokir_429' | 'akun_nonaktif';
  catatan: string;
}

export interface SecurityThrottleState {
  failedAttempts: number;
  lastFailedAt: number | null;
  lockedUntil: number | null;
}

export type AppPage =
  | 'pos'
  | 'meja'
  | 'pesanan'
  | 'menu'
  | 'stok'
  | 'pelanggan'
  | 'laporan'
  | 'kasir';

export interface PosDatabaseState {
  pelanggan: Pelanggan[];
  kasir: Kasir[];
  meja: Meja[];
  kategori_menu: KategoriMenu[];
  stok_bahan: StokBahan[];
  menu: MenuItem[];
  pesanan: Pesanan[];
  detail_pesanan: DetailPesanan[];
  pembayaran: Pembayaran[];
  resep: Resep[];
  audit_logs: LoginAuditEntry[];
}
