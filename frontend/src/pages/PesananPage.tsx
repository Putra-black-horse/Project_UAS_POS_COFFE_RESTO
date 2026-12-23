import React, { useMemo, useState } from 'react';
import {
  IconCheck,
  IconQrcode,
  IconReceipt,
  IconSearch,
  IconTrash,
  IconX,
} from '@tabler/icons-react';
import { usePos } from '../context/PosContext';
import { StatusPesanan } from '../types/pos';
import { formatRupiah, formatTanggalJam } from '../utils/format';
import { StatusBadge } from '../components/ui/StatusBadge';
import { ViewState } from '../components/ui/ViewState';
import { ReceiptModal } from '../components/ReceiptModal';
import { MidtransSnapModal } from '../components/MidtransSnapModal';

export const PesananPage: React.FC = () => {
  const { db, updateOrderStatus, deletePesanan } = usePos();
  const [statusFilter, setStatusFilter] = useState<'all' | StatusPesanan>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [receiptOrderId, setReceiptOrderId] = useState<number | null>(null);
  const [snapPaymentId, setSnapPaymentId] = useState<number | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const filteredOrders = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return db.pesanan.filter((p) => {
      const matchStatus = statusFilter === 'all' || p.status === statusFilter;
      const matchQuery =
        !q ||
        p.kode_pesanan.toLowerCase().includes(q) ||
        (p.catatan ?? '').toLowerCase().includes(q);
      return matchStatus && matchQuery;
    });
  }, [db.pesanan, statusFilter, searchQuery]);

  return (
    <div className="space-y-5">
      <div className="sketch-card p-5">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h1 className="text-3xl leading-none text-[#292524]">Antrean & Riwayat Pesanan</h1>
            <p className="mt-1 text-sm text-[#57534E]">
              Kelola siklus pesanan dari Draft, Diproses, Selesai, hingga Pembatalan di MySQL.
            </p>
          </div>
          <div className="relative w-full sm:w-72">
            <IconSearch
              size={18}
              stroke={1.85}
              className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-[#57534E]"
            />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Cari kode pesanan..."
              aria-label="Cari kode pesanan"
              className="sketch-input min-h-11 w-full py-2 pl-10 pr-3 text-sm"
            />
          </div>
        </div>

        <div className="mt-4 flex flex-wrap gap-2">
          {(['all', 'draft', 'proses', 'selesai', 'batal'] as const).map((st) => {
            const count =
              st === 'all'
                ? db.pesanan.length
                : db.pesanan.filter((p) => p.status === st).length;
            const active = statusFilter === st;
            return (
              <button
                key={st}
                type="button"
                onClick={() => setStatusFilter(st)}
                className={`min-h-11 rounded-[10px_4px_10px_4px] border-2 border-[#292524] px-3.5 py-2 text-xs font-bold capitalize transition-colors ${
                  active ? 'bg-[#292524] text-white' : 'bg-white text-[#292524] hover:bg-[#F3EDE2]'
                }`}
              >
                {st === 'all' ? 'Semua' : st} ({count})
              </button>
            );
          })}
        </div>
      </div>

      {notice && (
        <div
          role="status"
          className="sketch-card-flat flex items-center justify-between gap-3 border-[#15803D] bg-[#DCFCE7] px-4 py-3 text-xs font-semibold text-[#15803D]"
        >
          <span>{notice}</span>
          <button
            type="button"
            onClick={() => setNotice(null)}
            aria-label="Tutup pemberitahuan"
            className="flex h-11 w-11 shrink-0 items-center justify-center rounded border border-current"
          >
            <IconX size={14} stroke={2} />
          </button>
        </div>
      )}

      {errorMsg && (
        <div
          role="alert"
          className="sketch-card-flat border-[#B91C1C] bg-[#FEE2E2] px-4 py-3 text-xs font-semibold text-[#B91C1C]"
        >
          {errorMsg}
        </div>
      )}

      {filteredOrders.length === 0 ? (
        <ViewState
          variant="empty"
          title="Belum Ada Pesanan pada Filter Ini"
          description="Buat pesanan baru dari layar Kasir POS atau ubah filter status di atas."
          actionLabel="Tampilkan Semua Pesanan"
          onAction={() => {
            setStatusFilter('all');
            setSearchQuery('');
          }}
        />
      ) : (
        <div className="space-y-3.5">
          {filteredOrders.map((order) => {
            const details = db.detail_pesanan.filter((d) => d.id_pesanan === order.id_pesanan);
            const payment = db.pembayaran.find((p) => p.id_pesanan === order.id_pesanan);
            const meja = order.id_meja
              ? db.meja.find((m) => m.id_meja === order.id_meja)
              : null;
            const kasir = db.kasir.find((k) => k.id_kasir === order.id_kasir);
            const customer = order.id_pelanggan
              ? db.pelanggan.find((c) => c.id_pelanggan === order.id_pelanggan)
              : null;

            return (
              <article key={order.id_pesanan} className="sketch-card p-4 sm:p-5">
                <div className="flex flex-col gap-3 border-b-2 border-dashed border-[#292524] pb-3 sm:flex-row sm:items-center sm:justify-between">
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <h2 className="text-2xl leading-none tabular-nums text-[#292524]">
                        {order.kode_pesanan}
                      </h2>
                      <StatusBadge status={order.status} />
                      {payment && (
                        <StatusBadge
                          status={payment.status}
                          customLabel={`${payment.metode.toUpperCase()}: ${
                            payment.status === 'lunas'
                              ? 'Lunas'
                              : payment.status === 'pending'
                                ? 'Pending'
                                : 'Gagal'
                          }`}
                        />
                      )}
                    </div>
                    <p className="mt-1.5 text-xs text-[#57534E]">
                      {formatTanggalJam(order.tanggal)} | Kasir: {kasir?.nama ?? '-'} |{' '}
                      {order.tipe === 'dine_in'
                        ? `Dine-In (Meja ${meja?.nomor_meja ?? '-'})`
                        : 'Takeaway'}{' '}
                      {customer ? `| Pelanggan: ${customer.nama}` : '| Walk-in'}
                    </p>
                  </div>

                  <div className="text-left sm:text-right">
                    <p className="text-xs text-[#57534E]">Total Transaksi</p>
                    <p className="text-2xl font-extrabold tabular-nums text-[#C2410C]">
                      {formatRupiah(order.total)}
                    </p>
                  </div>
                </div>

                {/* Item lines */}
                <div className="mt-3 grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-3">
                  {details.map((d) => {
                    const menu = db.menu.find((m) => m.id_menu === d.id_menu);
                    return (
                      <div
                        key={d.id_detail}
                        className="rounded-[8px_3px_8px_3px] border border-[#292524] bg-[#FAF7F2] px-3 py-2 text-xs"
                      >
                        <div className="flex justify-between gap-2 font-bold">
                          <span>
                            {menu?.nama_menu ?? `Menu #${d.id_menu}`} x{d.qty}
                          </span>
                          <span className="tabular-nums">{formatRupiah(d.subtotal)}</span>
                        </div>
                        {d.catatan && (
                          <p className="mt-0.5 italic text-[#57534E]">Catatan: {d.catatan}</p>
                        )}
                      </div>
                    );
                  })}
                </div>

                {order.catatan && (
                  <p className="mt-2.5 text-xs text-[#57534E]">
                    <strong>Catatan Pesanan:</strong> {order.catatan}
                  </p>
                )}

                <div className="mt-4 grid grid-cols-1 gap-2 sm:flex sm:flex-wrap sm:items-center sm:justify-end">
                  <button
                    type="button"
                    onClick={() => setReceiptOrderId(order.id_pesanan)}
                    className="sketch-btn inline-flex min-h-11 items-center justify-center gap-1.5 bg-white px-3.5 py-2 text-xs font-bold text-[#292524]"
                  >
                    <IconReceipt size={16} stroke={1.85} />
                    <span>Lihat Struk</span>
                  </button>

                  {payment && payment.status === 'pending' && order.status !== 'batal' && (
                    <button
                      type="button"
                      onClick={() => setSnapPaymentId(payment.id_pembayaran)}
                      className="sketch-btn inline-flex min-h-11 items-center justify-center gap-1.5 bg-[#FEF3C7] px-3.5 py-2 text-xs font-bold text-[#B45309]"
                    >
                      <IconQrcode size={16} stroke={1.85} />
                      <span>Buka Midtrans Snap</span>
                    </button>
                  )}

                  {order.status === 'proses' && (
                    <button
                      type="button"
                      onClick={async () => {
                        setErrorMsg(null);
                        const res = await updateOrderStatus(order.id_pesanan, 'selesai');
                        if (!res.ok) {
                          setErrorMsg(res.error ?? 'Gagal menyelesaikan pesanan.');
                          return;
                        }
                        setNotice(
                          `Pesanan ${order.kode_pesanan} ditandai Selesai${
                            meja ? ` dan Meja ${meja.nomor_meja} kembali Kosong.` : '.'
                          }`
                        );
                      }}
                      className="sketch-btn inline-flex min-h-11 items-center justify-center gap-1.5 bg-[#15803D] px-3.5 py-2 text-xs font-bold text-white"
                    >
                      <IconCheck size={16} stroke={2} />
                      <span>Tandai Selesai</span>
                    </button>
                  )}

                  {(order.status === 'draft' || order.status === 'proses') && (
                    <button
                      type="button"
                      onClick={async () => {
                        setErrorMsg(null);
                        const res = await updateOrderStatus(order.id_pesanan, 'batal');
                        if (!res.ok) {
                          setErrorMsg(res.error ?? 'Gagal membatalkan pesanan.');
                          return;
                        }
                        setNotice(
                          `Pesanan ${order.kode_pesanan} dibatalkan.${
                            order.stok_dipotong ? ' Stok bahan telah dikembalikan.' : ''
                          }`
                        );
                      }}
                      className="sketch-btn inline-flex min-h-11 items-center justify-center gap-1.5 bg-[#FEE2E2] px-3.5 py-2 text-xs font-bold text-[#B91C1C]"
                    >
                      <IconX size={16} stroke={2} />
                      <span>Batalkan Pesanan</span>
                    </button>
                  )}

                  {(order.status === 'draft' || order.status === 'batal') && (
                    <button
                      type="button"
                      onClick={async () => {
                        setErrorMsg(null);
                        const res = await deletePesanan(order.id_pesanan);
                        if (!res.ok) {
                          setErrorMsg(res.error ?? 'Gagal menghapus pesanan.');
                          return;
                        }
                        setNotice(`Pesanan ${order.kode_pesanan} berhasil dihapus dari database.`);
                      }}
                      className="sketch-btn inline-flex min-h-11 items-center justify-center gap-1.5 bg-white px-3.5 py-2 text-xs font-bold text-[#B91C1C]"
                    >
                      <IconTrash size={16} stroke={1.85} />
                      <span>Hapus</span>
                    </button>
                  )}
                </div>
              </article>
            );
          })}
        </div>
      )}

      <ReceiptModal
        open={receiptOrderId !== null}
        onClose={() => setReceiptOrderId(null)}
        pesananId={receiptOrderId}
      />

      <MidtransSnapModal
        open={snapPaymentId !== null}
        onClose={() => setSnapPaymentId(null)}
        pembayaranId={snapPaymentId}
        onSettled={(pesananId, stockNote) => {
          setSnapPaymentId(null);
          setReceiptOrderId(pesananId);
          setNotice(`Pembayaran settlement berhasil. Stok terpotong: ${stockNote}`);
        }}
        onFailed={() => {
          setSnapPaymentId(null);
          setNotice('Pembayaran kedaluwarsa/ditolak. Pesanan dibatalkan tanpa memotong stok.');
        }}
      />
    </div>
  );
};
