import React, { useState } from 'react';
import {
  IconCheck,
  IconCreditCard,
  IconDeviceMobile,
  IconExternalLink,
  IconLoader2,
  IconQrcode,
  IconX,
} from '@tabler/icons-react';
import { SketchModal } from './ui/SketchModal';
import { usePos } from '../context/PosContext';
import { formatRupiah } from '../utils/format';

declare global {
  interface Window {
    snap?: {
      pay: (
        token: string,
        callbacks?: {
          onSuccess?: () => void;
          onPending?: () => void;
          onError?: () => void;
          onClose?: () => void;
        }
      ) => void;
    };
  }
}

interface MidtransSnapModalProps {
  open: boolean;
  onClose: () => void;
  pembayaranId: number | null;
  onSettled: (pesananId: number, deductedSummaryText: string) => void;
  onFailed: (pesananId: number) => void;
}

export const MidtransSnapModal: React.FC<MidtransSnapModalProps> = ({
  open,
  onClose,
  pembayaranId,
  onSettled,
  onFailed,
}) => {
  const { db, paymentConfig, simulateMidtransWebhook } = usePos();
  const [processing, setProcessing] = useState(false);
  const [snapError, setSnapError] = useState<string | null>(null);

  const payment = db.pembayaran.find((p) => p.id_pembayaran === pembayaranId) ?? null;
  const order = payment ? db.pesanan.find((o) => o.id_pesanan === payment.id_pesanan) ?? null : null;

  if (!payment || !order) return null;

  const handleWebhookAction = async (outcome: 'settlement' | 'expire' | 'deny') => {
    setProcessing(true);
    setSnapError(null);
    try {
      const result = await simulateMidtransWebhook(payment.id_pembayaran, outcome);
      if (!result) return;
      if (outcome === 'settlement') {
        const stockNote =
          result.deductedStocks.length > 0
            ? result.deductedStocks
                .map((s) => `${s.nama_bahan} -${s.berkurang} ${s.satuan}`)
                .join(', ')
            : 'Tidak ada resep tertaut';
        onSettled(order.id_pesanan, stockNote);
      } else {
        onFailed(order.id_pesanan);
      }
    } catch (err) {
      setSnapError(err instanceof Error ? err.message : 'Gagal memproses notifikasi Midtrans.');
    } finally {
      setProcessing(false);
    }
  };

  const handleOpenOfficialSnap = () => {
    if (!payment.snap_token) return;
    setSnapError(null);

    if (window.snap) {
      window.snap.pay(payment.snap_token, {
        onSuccess: () => void handleWebhookAction('settlement'),
        onPending: () => onClose(),
        onError: () => void handleWebhookAction('deny'),
      });
      return;
    }

    const existingScript = document.getElementById('midtrans-snap-script') as HTMLScriptElement | null;
    if (existingScript) {
      setSnapError('Memuat Midtrans Snap.js... Silakan tekan tombol lagi dalam beberapa detik.');
      return;
    }

    const script = document.createElement('script');
    script.id = 'midtrans-snap-script';
    script.src = paymentConfig.snap_js_url;
    script.setAttribute('data-client-key', paymentConfig.client_key);
    script.onload = () => {
      if (window.snap && payment.snap_token) {
        window.snap.pay(payment.snap_token, {
          onSuccess: () => void handleWebhookAction('settlement'),
          onPending: () => onClose(),
          onError: () => void handleWebhookAction('deny'),
        });
      }
    };
    script.onerror = () => {
      setSnapError(
        'Gagal memuat Midtrans Snap.js. Gunakan Simulator Webhook Sandbox atau tautan Redirect URL.'
      );
    };
    document.body.appendChild(script);
  };

  const MethodIcon =
    payment.metode === 'qris'
      ? IconQrcode
      : payment.metode === 'ewallet'
        ? IconDeviceMobile
        : IconCreditCard;

  return (
    <SketchModal
      open={open}
      onClose={onClose}
      title="Midtrans Snap Sandbox"
      subtitle={
        paymentConfig.is_live_sandbox_configured
          ? 'Terhubung ke Midtrans Sandbox API (Live Test Keys)'
          : 'Mode Sandbox Demo Simulator (Server Key Midtrans belum diisi di backend/.env)'
      }
      maxWidthClass="max-w-md"
    >
      <div className="space-y-4">
        <div className="sketch-card-flat bg-white p-4">
          <div className="flex items-center justify-between border-b border-dashed border-[#292524] pb-3">
            <div>
              <p className="text-xs font-semibold uppercase tracking-wide text-[#57534E]">
                Order ID Midtrans
              </p>
              <p className="text-sm font-bold tabular-nums text-[#292524]">
                {order.kode_pesanan}
              </p>
            </div>
            <div className="text-right">
              <p className="text-xs font-semibold uppercase tracking-wide text-[#57534E]">
                Total Bayar
              </p>
              <p className="text-lg font-extrabold tabular-nums text-[#C2410C]">
                {formatRupiah(order.total)}
              </p>
            </div>
          </div>

          <div className="mt-3 flex items-center gap-3">
            <MethodIcon size={28} stroke={1.85} className="text-[#292524] shrink-0" />
            <div className="min-w-0">
              <p className="text-sm font-bold uppercase text-[#292524]">
                Kanal: {payment.metode}
              </p>
              <p className="truncate text-xs text-[#57534E] tabular-nums">
                Snap Token: {payment.snap_token ?? '-'}
              </p>
            </div>
          </div>

          {paymentConfig.is_live_sandbox_configured && (
            <div className="mt-3 flex flex-wrap gap-2 border-t border-dashed border-[#292524] pt-3">
              <button
                type="button"
                onClick={handleOpenOfficialSnap}
                className="sketch-btn inline-flex min-h-11 flex-1 items-center justify-center gap-1.5 bg-[#C2410C] px-3 py-2 text-xs font-bold text-white"
              >
                <IconExternalLink size={16} stroke={1.85} />
                <span>Buka Snap Pop-up Midtrans</span>
              </button>
              {payment.payment_url && (
                <a
                  href={payment.payment_url}
                  target="_blank"
                  rel="noreferrer"
                  className="sketch-btn inline-flex min-h-11 items-center justify-center gap-1.5 bg-[#FAF7F2] px-3 py-2 text-xs font-bold text-[#292524]"
                >
                  <IconExternalLink size={16} stroke={1.85} />
                  <span>Halaman Bayar</span>
                </a>
              )}
            </div>
          )}

          {payment.metode === 'qris' ? (
            <div className="mt-4 flex flex-col items-center rounded-[10px_4px_10px_4px] border-2 border-dashed border-[#292524] bg-[#FAF7F2] p-4 text-center">
              <svg
                width="136"
                height="136"
                viewBox="0 0 136 136"
                aria-label="Ilustrasi kode QRIS Sandbox"
                className="border-2 border-[#292524] bg-white p-2"
              >
                <rect x="8" y="8" width="32" height="32" fill="none" stroke="#292524" strokeWidth="5" />
                <rect x="17" y="17" width="14" height="14" fill="#292524" />
                <rect x="96" y="8" width="32" height="32" fill="none" stroke="#292524" strokeWidth="5" />
                <rect x="105" y="17" width="14" height="14" fill="#292524" />
                <rect x="8" y="96" width="32" height="32" fill="none" stroke="#292524" strokeWidth="5" />
                <rect x="17" y="105" width="14" height="14" fill="#292524" />
                <rect x="52" y="12" width="10" height="10" fill="#292524" />
                <rect x="68" y="18" width="14" height="10" fill="#292524" />
                <rect x="50" y="34" width="22" height="10" fill="#292524" />
                <rect x="12" y="54" width="14" height="14" fill="#292524" />
                <rect x="34" y="56" width="18" height="10" fill="#292524" />
                <rect x="60" y="52" width="18" height="18" fill="#C2410C" />
                <rect x="86" y="56" width="14" height="14" fill="#292524" />
                <rect x="108" y="52" width="16" height="10" fill="#292524" />
                <rect x="52" y="80" width="12" height="12" fill="#292524" />
                <rect x="74" y="82" width="20" height="10" fill="#292524" />
                <rect x="52" y="102" width="16" height="16" fill="#292524" />
                <rect x="78" y="104" width="14" height="18" fill="#292524" />
                <rect x="102" y="98" width="22" height="12" fill="#292524" />
                <rect x="108" y="116" width="16" height="10" fill="#292524" />
              </svg>
              <p className="mt-2 text-xs text-[#57534E]">
                Pindai QR simulasi di atas atau picu callback webhook Sandbox di bawah.
              </p>
            </div>
          ) : (
            <div className="mt-4 rounded-[10px_4px_10px_4px] border-2 border-dashed border-[#292524] bg-[#FAF7F2] p-3.5 text-xs">
              <p className="font-semibold text-[#292524]">Nomor Virtual Account / Referensi Uji</p>
              <p className="mt-1 font-bold text-base tabular-nums text-[#292524]">
                8801 0812 {String(order.id_pesanan).padStart(4, '0')} 9921
              </p>
              <p className="mt-1 text-[#57534E]">
                Gunakan tombol webhook di bawah untuk menguji status settlement atau kedaluwarsa.
              </p>
            </div>
          )}
        </div>

        {snapError && (
          <p
            role="alert"
            className="rounded-md border border-[#B91C1C] bg-[#FEE2E2] px-3 py-2 text-xs font-semibold text-[#B91C1C]"
          >
            {snapError}
          </p>
        )}

        <div className="space-y-2">
          <p className="text-xs font-semibold text-[#57534E]">
            Simulator Callback Midtrans (POST /api/payments/midtrans/simulate)
          </p>
          <button
            type="button"
            disabled={processing}
            onClick={() => void handleWebhookAction('settlement')}
            className="sketch-btn flex min-h-11 w-full items-center justify-center gap-2 bg-[#15803D] px-4 py-2.5 text-sm font-semibold text-white"
          >
            {processing ? (
              <IconLoader2 size={18} stroke={1.85} className="animate-spin" />
            ) : (
              <IconCheck size={18} stroke={1.85} />
            )}
            <span>Simulasi Settlement (Lunas & Potong Stok MySQL)</span>
          </button>

          <button
            type="button"
            disabled={processing}
            onClick={() => void handleWebhookAction('expire')}
            className="sketch-btn flex min-h-11 w-full items-center justify-center gap-2 bg-[#FEE2E2] px-4 py-2.5 text-sm font-semibold text-[#B91C1C]"
          >
            <IconX size={18} stroke={1.85} />
            <span>Simulasi Expire / Deny (Gagal, Stok Tetap)</span>
          </button>

          <button
            type="button"
            disabled={processing}
            onClick={onClose}
            className="sketch-btn flex min-h-11 w-full items-center justify-center bg-white px-4 py-2 text-sm font-semibold text-[#292524]"
          >
            Biarkan Pending & Tutup
          </button>
        </div>
      </div>
    </SketchModal>
  );
};
