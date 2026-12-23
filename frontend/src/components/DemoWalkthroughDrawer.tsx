import React, { useEffect } from 'react';
import {
  IconBook,
  IconPackages,
  IconQrcode,
  IconRefresh,
  IconShieldLock,
  IconX,
} from '@tabler/icons-react';
import { AppPage } from '../types/pos';
import { usePos } from '../context/PosContext';

interface DemoWalkthroughDrawerProps {
  open: boolean;
  onClose: () => void;
  isAuthenticated: boolean;
  onNavigate?: (page: AppPage) => void;
}

export const DemoWalkthroughDrawer: React.FC<DemoWalkthroughDrawerProps> = ({
  open,
  onClose,
  isAuthenticated,
  onNavigate,
}) => {
  const { resetDemoData, logout } = usePos();

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, onClose]);

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex justify-end bg-[#292524]/45 no-print"
      role="dialog"
      aria-modal="true"
      aria-label="Panduan Demo Interaktif"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <aside className="flex h-full w-full max-w-md flex-col border-l-2 border-[#292524] bg-[#FAF7F2]">
        <div className="flex items-center justify-between border-b-2 border-[#292524] bg-[#F3EDE2] px-5 py-4">
          <div className="flex items-center gap-2.5">
            <IconBook size={22} stroke={1.85} className="text-[#C2410C]" />
            <div>
              <h2 className="text-2xl leading-none text-[#292524]">Panduan Pengujian Demo</h2>
              <p className="mt-1 text-xs text-[#57534E]">
                Alur uji coba sesuai PRD v1.1 (Bagian 7.2)
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Tutup panduan demo"
            className="sketch-btn flex h-11 w-11 items-center justify-center bg-white text-[#292524]"
          >
            <IconX size={20} stroke={1.85} />
          </button>
        </div>

        <div className="flex-1 space-y-4 overflow-y-auto p-5">
          <div className="sketch-card p-4">
            <div className="flex items-start gap-3">
              <IconShieldLock size={22} stroke={1.85} className="mt-0.5 shrink-0 text-[#C2410C]" />
              <div>
                <h3 className="text-xl text-[#292524]">1. Uji Keamanan Login</h3>
                <p className="mt-1 text-sm text-[#57534E]">
                  Coba masukkan kata sandi salah sebanyak 3 kali untuk memicu verifikasi CAPTCHA
                  adaptif, lalu 5 kali dalam 5 menit untuk menguji kunci akun 15 menit (HTTP 429).
                </p>
                {isAuthenticated && (
                  <button
                    type="button"
                    onClick={() => {
                      logout();
                      onClose();
                    }}
                    className="sketch-btn mt-3 min-h-11 bg-[#F3EDE2] px-3.5 py-2 text-xs font-semibold text-[#292524]"
                  >
                    Keluar ke Halaman Login untuk Uji Keamanan
                  </button>
                )}
              </div>
            </div>
          </div>

          <div className="sketch-card p-4">
            <div className="flex items-start gap-3">
              <IconPackages size={22} stroke={1.85} className="mt-0.5 shrink-0 text-[#C2410C]" />
              <div>
                <h3 className="text-xl text-[#292524]">2. Transaksi Dine-In & Potong Stok</h3>
                <p className="mt-1 text-sm text-[#57534E]">
                  Pilih layanan Dine-In, pilih meja kosong, tambahkan Caffe Latte ke keranjang, lalu
                  selesaikan pembayaran Tunai. Meja otomatis menjadi Terisi dan stok Biji Kopi serta
                  Susu Segar berkurang sesuai takaran resep.
                </p>
                {isAuthenticated && onNavigate && (
                  <div className="mt-3 flex flex-wrap gap-2">
                    <button
                      type="button"
                      onClick={() => {
                        onNavigate('pos');
                        onClose();
                      }}
                      className="sketch-btn min-h-11 bg-[#C2410C] px-3.5 py-2 text-xs font-semibold text-white"
                    >
                      Buka Layar Kasir POS
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        onNavigate('stok');
                        onClose();
                      }}
                      className="sketch-btn min-h-11 bg-white px-3.5 py-2 text-xs font-semibold text-[#292524]"
                    >
                      Cek Stok Bahan
                    </button>
                  </div>
                )}
              </div>
            </div>
          </div>

          <div className="sketch-card p-4">
            <div className="flex items-start gap-3">
              <IconQrcode size={22} stroke={1.85} className="mt-0.5 shrink-0 text-[#C2410C]" />
              <div>
                <h3 className="text-xl text-[#292524]">3. Simulasi Midtrans Snap Sandbox</h3>
                <p className="mt-1 text-sm text-[#57534E]">
                  Pada modal pembayaran POS, pilih QRIS atau E-Wallet. Pesanan dibuat berstatus
                  Pending tanpa memotong stok, lalu uji callback Settlement (Lunas) atau Expire
                  (Gagal) di jendela Snap Simulator.
                </p>
                {isAuthenticated && onNavigate && (
                  <button
                    type="button"
                    onClick={() => {
                      onNavigate('pesanan');
                      onClose();
                    }}
                    className="sketch-btn mt-3 min-h-11 bg-white px-3.5 py-2 text-xs font-semibold text-[#292524]"
                  >
                    Pantau Antrean & Pembayaran Pending
                  </button>
                )}
              </div>
            </div>
          </div>
        </div>

        <div className="border-t-2 border-[#292524] bg-[#F3EDE2] p-4">
          <button
            type="button"
            onClick={async () => {
              await resetDemoData();
              onClose();
            }}
            className="sketch-btn flex min-h-11 w-full items-center justify-center gap-2 bg-white px-4 py-2 text-sm font-semibold text-[#292524]"
          >
            <IconRefresh size={18} stroke={1.85} />
            <span>Reset Ulang Data Demo ke Kondisi Awal</span>
          </button>
        </div>
      </aside>
    </div>
  );
};
