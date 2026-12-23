import React, { useMemo, useState } from 'react';
import { IconDownload, IconPrinter } from '@tabler/icons-react';
import { usePos } from '../context/PosContext';
import { downloadCsv, formatRupiah, formatTanggalInput } from '../utils/format';
import { ViewState } from '../components/ui/ViewState';

export const LaporanPage: React.FC = () => {
  const { db } = usePos();
  const todayStr = formatTanggalInput(new Date());
  const [startDate, setStartDate] = useState(todayStr);
  const [endDate, setEndDate] = useState(todayStr);

  // Filter paid orders within the selected date range
  const ordersInRange = useMemo(() => {
    return db.pesanan.filter((p) => {
      const dateOnly = p.tanggal.slice(0, 10);
      return dateOnly >= startDate && dateOnly <= endDate && p.status !== 'batal';
    });
  }, [db.pesanan, startDate, endDate]);

  const paidOrders = useMemo(() => {
    return ordersInRange.filter((o) => {
      const pay = db.pembayaran.find((p) => p.id_pesanan === o.id_pesanan);
      return pay?.status === 'lunas';
    });
  }, [ordersInRange, db.pembayaran]);

  const completedCount = ordersInRange.filter((o) => o.status === 'selesai').length;
  const totalRevenue = paidOrders.reduce((s, o) => s + o.total, 0);
  const averageOrderValue = paidOrders.length > 0 ? totalRevenue / paidOrders.length : 0;

  // Cash vs Non-Cash breakdown from actual pembayaran rows
  const paymentBreakdown = useMemo(() => {
    let tunai = 0;
    let nonTunai = 0;
    for (const o of paidOrders) {
      const pay = db.pembayaran.find((p) => p.id_pesanan === o.id_pesanan && p.status === 'lunas');
      if (!pay) continue;
      if (pay.metode === 'tunai') tunai += o.total;
      else nonTunai += o.total;
    }
    return { tunai, nonTunai };
  }, [paidOrders, db.pembayaran]);

  // Top-selling menu items & gross margin estimation from resep + stok_bahan.harga_beli
  const menuStats = useMemo(() => {
    const map = new Map<
      number,
      { nama: string; qty: number; omzet: number; estimasiHpp: number }
    >();
    const paidOrderIds = new Set(paidOrders.map((o) => o.id_pesanan));

    for (const d of db.detail_pesanan) {
      if (!paidOrderIds.has(d.id_pesanan)) continue;
      const menu = db.menu.find((m) => m.id_menu === d.id_menu);
      if (!menu) continue;

      const unitHpp = db.resep
        .filter((r) => r.id_menu === menu.id_menu)
        .reduce((sum, r) => {
          const b = db.stok_bahan.find((sb) => sb.id_bahan === r.id_bahan);
          return sum + (b ? b.harga_beli * r.takaran : 0);
        }, 0);

      const prev = map.get(menu.id_menu) ?? {
        nama: menu.nama_menu,
        qty: 0,
        omzet: 0,
        estimasiHpp: 0,
      };
      map.set(menu.id_menu, {
        nama: menu.nama_menu,
        qty: prev.qty + d.qty,
        omzet: prev.omzet + d.subtotal,
        estimasiHpp: prev.estimasiHpp + unitHpp * d.qty,
      });
    }

    return Array.from(map.values()).sort((a, b) => b.qty - a.qty);
  }, [paidOrders, db.detail_pesanan, db.menu, db.resep, db.stok_bahan]);

  const maxQty = menuStats[0]?.qty ?? 1;

  const handleExportCsv = () => {
    const rows: string[][] = [
      ['Kode Pesanan', 'Tanggal', 'Tipe', 'Status Pesanan', 'Metode Bayar', 'Total (Rp)'],
      ...paidOrders.map((o) => {
        const pay = db.pembayaran.find((p) => p.id_pesanan === o.id_pesanan);
        return [
          o.kode_pesanan,
          o.tanggal,
          o.tipe,
          o.status,
          pay?.metode ?? '-',
          String(o.total),
        ];
      }),
    ];
    downloadCsv(`laporan-pos-kafe-${startDate}-sd-${endDate}.csv`, rows);
  };

  return (
    <div className="space-y-5">
      <div className="sketch-card flex flex-col gap-4 p-5 lg:flex-row lg:items-end lg:justify-between">
        <div>
          <h1 className="text-3xl leading-none text-[#292524]">Ringkasan & Laporan Penjualan</h1>
          <p className="mt-1 text-sm text-[#57534E]">
            Seluruh angka dihitung langsung dari data transaksi lunas dan takaran resep bahan baku.
          </p>
        </div>

        <div className="grid grid-cols-2 gap-2.5 sm:flex sm:flex-wrap sm:items-end no-print">
          <div className="min-w-0">
            <label htmlFor="rep-start" className="mb-1 block text-xs font-semibold text-[#57534E]">
              Dari Tanggal
            </label>
            <input
              id="rep-start"
              type="date"
              value={startDate}
              onChange={(e) => setStartDate(e.target.value)}
              className="sketch-input min-h-11 w-full px-2.5 py-2 text-xs font-semibold sm:w-auto sm:px-3"
            />
          </div>
          <div className="min-w-0">
            <label htmlFor="rep-end" className="mb-1 block text-xs font-semibold text-[#57534E]">
              Sampai Tanggal
            </label>
            <input
              id="rep-end"
              type="date"
              value={endDate}
              onChange={(e) => setEndDate(e.target.value)}
              className="sketch-input min-h-11 w-full px-2.5 py-2 text-xs font-semibold sm:w-auto sm:px-3"
            />
          </div>
          <button
            type="button"
            disabled={paidOrders.length === 0}
            onClick={handleExportCsv}
            className="sketch-btn inline-flex min-h-11 items-center justify-center gap-1.5 bg-white px-3.5 py-2 text-xs font-bold text-[#292524]"
          >
            <IconDownload size={16} stroke={1.85} />
            <span>Ekspor CSV</span>
          </button>
          <button
            type="button"
            onClick={() => window.print()}
            className="sketch-btn inline-flex min-h-11 items-center justify-center gap-1.5 bg-[#C2410C] px-3.5 py-2 text-xs font-bold text-white"
          >
            <IconPrinter size={16} stroke={1.85} />
            <span>Cetak / PDF</span>
          </button>
        </div>
      </div>

      {/* Asymmetric Focal Summary: Featured Omzet + Supporting Breakdown */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
        <div className="sketch-paper p-5 lg:col-span-5 flex flex-col justify-between">
          <div>
            <p className="text-xs font-bold uppercase tracking-wide text-[#57534E]">
              Total Omzet Lunas ({startDate === endDate ? startDate : `${startDate} s.d. ${endDate}`})
            </p>
            <p className="mt-2 text-2xl sm:text-3xl lg:text-4xl font-extrabold tabular-nums text-[#C2410C]">
              {formatRupiah(totalRevenue)}
            </p>
          </div>
          <div className="mt-4 grid grid-cols-2 gap-3 border-t border-dashed border-[#292524] pt-3 text-xs">
            <div>
              <span className="text-[#57534E]">Pembayaran Tunai</span>
              <p className="mt-0.5 text-base font-bold tabular-nums text-[#292524]">
                {formatRupiah(paymentBreakdown.tunai)}
              </p>
            </div>
            <div>
              <span className="text-[#57534E]">Pembayaran Non-Tunai</span>
              <p className="mt-0.5 text-base font-bold tabular-nums text-[#292524]">
                {formatRupiah(paymentBreakdown.nonTunai)}
              </p>
            </div>
          </div>
        </div>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:col-span-7">
          <div className="sketch-card p-5">
            <p className="text-xs font-bold uppercase tracking-wide text-[#57534E]">
              Transaksi Lunas & Selesai
            </p>
            <p className="mt-2 text-3xl font-extrabold tabular-nums text-[#292524]">
              {paidOrders.length} lunas
            </p>
            <p className="mt-1 text-xs text-[#57534E]">
              {completedCount} di antaranya sudah berstatus Selesai
            </p>
          </div>

          <div className="sketch-card p-5">
            <p className="text-xs font-bold uppercase tracking-wide text-[#57534E]">
              Rata-Rata Nilai Pesanan (AOV)
            </p>
            <p className="mt-2 text-3xl font-extrabold tabular-nums text-[#292524]">
              {formatRupiah(averageOrderValue)}
            </p>
            <p className="mt-1 text-xs text-[#57534E]">
              Dihitung dari total omzet dibagi transaksi lunas
            </p>
          </div>
        </div>
      </div>

      {/* Menu Terlaris & Estimasi Margin */}
      {menuStats.length === 0 ? (
        <ViewState
          variant="empty"
          title="Belum Ada Penjualan Lunas pada Rentang Tanggal Ini"
          description="Coba perluas rentang tanggal atau selesaikan transaksi baru di Layar Kasir POS."
          actionLabel="Kembali ke Tanggal Hari Ini"
          onAction={() => {
            setStartDate(todayStr);
            setEndDate(todayStr);
          }}
        />
      ) : (
        <div className="sketch-card p-5">
          <h2 className="text-2xl text-[#292524]">
            Peringkat Menu Terlaris & Estimasi Margin Kotor (dari Resep)
          </h2>
          <p className="mt-0.5 text-xs text-[#57534E]">
            Membandingkan omzet menu dengan akumulasi biaya bahan baku berdasarkan resep.
          </p>

          <div className="mt-4 space-y-3">
            {menuStats.map((row) => {
              const margin = row.omzet - row.estimasiHpp;
              const widthPct = Math.max(8, Math.round((row.qty / maxQty) * 100));
              return (
                <div
                  key={row.nama}
                  className="rounded-[10px_4px_10px_4px] border border-[#292524] bg-[#FAF7F2] p-3"
                >
                  <div className="flex flex-col gap-1 sm:flex-row sm:items-center sm:justify-between">
                    <span className="text-sm font-bold text-[#292524]">
                      {row.nama} ({row.qty} porsi)
                    </span>
                    <div className="flex flex-wrap gap-3 text-xs tabular-nums">
                      <span>
                        Omzet: <strong>{formatRupiah(row.omzet)}</strong>
                      </span>
                      <span className="text-[#57534E]">
                        Est. HPP: {formatRupiah(row.estimasiHpp)}
                      </span>
                      <span className="font-bold text-[#15803D]">
                        Margin Kotor: {formatRupiah(margin)}
                      </span>
                    </div>
                  </div>
                  <div className="mt-2 h-3 w-full overflow-hidden rounded-sm border border-[#292524] bg-white">
                    <div
                      className="h-full bg-[#C2410C]"
                      style={{ width: `${widthPct}%` }}
                      aria-hidden="true"
                    />
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
};
