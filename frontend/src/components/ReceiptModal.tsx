import React, { useEffect } from 'react';
import { IconPrinter } from '@tabler/icons-react';
import { SketchModal } from './ui/SketchModal';
import { StatusBadge } from './ui/StatusBadge';
import { usePos } from '../context/PosContext';
import { formatRupiah, formatTanggalJam } from '../utils/format';
import restoLogo from '../assets/Resto_Logo.png';

interface ReceiptModalProps {
  open: boolean;
  onClose: () => void;
  pesananId: number | null;
}

export const ReceiptModal: React.FC<ReceiptModalProps> = ({ open, onClose, pesananId }) => {
  const { db } = usePos();

  const order = db.pesanan.find((p) => p.id_pesanan === pesananId) ?? null;

  useEffect(() => {
    if (!open || !order) return;
    const prevTitle = document.title;
    document.title = `Struk-${order.kode_pesanan}`;
    return () => {
      document.title = prevTitle;
    };
  }, [open, order]);

  if (!order) return null;

  const details = db.detail_pesanan.filter((d) => d.id_pesanan === order.id_pesanan);
  const payment = db.pembayaran.find((p) => p.id_pesanan === order.id_pesanan) ?? null;
  const cashier = db.kasir.find((k) => k.id_kasir === order.id_kasir);
  const table = order.id_meja ? db.meja.find((m) => m.id_meja === order.id_meja) : null;
  const customer = order.id_pelanggan
    ? db.pelanggan.find((c) => c.id_pelanggan === order.id_pelanggan)
    : null;

  return (
    <SketchModal
      open={open}
      onClose={onClose}
      title="Pratinjau Struk Pesanan"
      subtitle={`Kode transaksi ${order.kode_pesanan}`}
      maxWidthClass="max-w-md"
      printable={true}
    >
      <div className="print-only-area mx-auto bg-white p-5 border-2 border-[#292524] rounded-[12px_4px_14px_4px]">
        <div className="flex flex-col items-center text-center pb-3">
          <img
            src={restoLogo}
            alt="Logo Kopi Sketsa"
            className="h-14 w-14 object-contain mb-1"
          />
          <h3 className="text-2xl text-[#292524]">Kopi Sketsa Kafe</h3>
          <p className="text-xs text-[#57534E]">Jl. Sketsa Kopi No. 24, Bandung</p>
          <p className="text-xs text-[#57534E]">Telp: 022-8810-2026</p>
        </div>

        <div className="receipt-zigzag py-2.5 text-xs space-y-1">
          <div className="flex justify-between gap-2">
            <span className="text-[#57534E]">Kode Pesanan</span>
            <span className="font-semibold tabular-nums">{order.kode_pesanan}</span>
          </div>
          <div className="flex justify-between gap-2">
            <span className="text-[#57534E]">Waktu</span>
            <span className="tabular-nums">{formatTanggalJam(order.tanggal)}</span>
          </div>
          <div className="flex justify-between gap-2">
            <span className="text-[#57534E]">Kasir</span>
            <span>{cashier?.nama ?? '-'}</span>
          </div>
          <div className="flex justify-between gap-2">
            <span className="text-[#57534E]">Layanan</span>
            <span>
              {order.tipe === 'dine_in'
                ? `Dine-In (${table ? table.nomor_meja : 'Meja'})`
                : 'Takeaway'}
            </span>
          </div>
          {customer && (
            <div className="flex justify-between gap-2">
              <span className="text-[#57534E]">Pelanggan</span>
              <span>{customer.nama}</span>
            </div>
          )}
        </div>

        <div className="py-3 space-y-2 border-b-2 border-dashed border-[#292524]">
          {details.map((item) => {
            const menu = db.menu.find((m) => m.id_menu === item.id_menu);
            return (
              <div key={item.id_detail} className="text-xs">
                <div className="flex justify-between gap-2 font-semibold text-[#292524]">
                  <span>
                    {menu?.nama_menu ?? `Menu #${item.id_menu}`} x{item.qty}
                  </span>
                  <span className="tabular-nums">{formatRupiah(item.subtotal)}</span>
                </div>
                <div className="flex justify-between text-[11px] text-[#57534E]">
                  <span>@ {formatRupiah(item.harga_satuan)}</span>
                  {item.catatan && <span className="italic">Catatan: {item.catatan}</span>}
                </div>
              </div>
            );
          })}
        </div>

        {order.catatan && (
          <p className="py-2 text-xs text-[#57534E] border-b border-dashed border-[#292524]">
            Catatan Pesanan: {order.catatan}
          </p>
        )}

        <div className="pt-3 space-y-1.5 text-xs">
          <div className="flex justify-between text-base font-bold text-[#292524]">
            <span>Total Tagihan</span>
            <span className="tabular-nums">{formatRupiah(order.total)}</span>
          </div>
          {payment ? (
            <>
              <div className="flex justify-between items-center">
                <span className="text-[#57534E]">Metode Pembayaran</span>
                <span className="uppercase font-semibold">{payment.metode}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-[#57534E]">Jumlah Bayar</span>
                <span className="tabular-nums">{formatRupiah(payment.jumlah_bayar)}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-[#57534E]">Kembalian</span>
                <span className="tabular-nums font-semibold">{formatRupiah(payment.kembalian)}</span>
              </div>
              <div className="flex justify-between items-center pt-1">
                <span className="text-[#57534E]">Status Pembayaran</span>
                <StatusBadge status={payment.status} />
              </div>
              {payment.external_id && (
                <div className="flex justify-between text-[11px] text-[#57534E]">
                  <span>Referensi Pembayaran</span>
                  <span className="tabular-nums">{payment.external_id}</span>
                </div>
              )}
            </>
          ) : (
            <p className="text-[#B45309] font-medium">Belum ada catatan pembayaran.</p>
          )}
        </div>

        <p className="mt-4 pt-3 border-t-2 border-dashed border-[#292524] text-center font-sketch text-base text-[#292524]">
          Terima kasih telah singgah di Kopi Sketsa.
        </p>
      </div>

      <div className="mt-4 flex flex-wrap justify-end gap-2.5 no-print">
        <button
          type="button"
          onClick={onClose}
          className="sketch-btn min-h-11 bg-white px-4 py-2 text-sm font-semibold text-[#292524]"
        >
          Tutup
        </button>
        <button
          type="button"
          onClick={() => window.print()}
          className="sketch-btn inline-flex min-h-11 items-center gap-2 bg-[#C2410C] px-4 py-2 text-sm font-semibold text-white"
        >
          <IconPrinter size={18} stroke={1.85} />
          <span>Cetak Struk</span>
        </button>
      </div>
    </SketchModal>
  );
};
