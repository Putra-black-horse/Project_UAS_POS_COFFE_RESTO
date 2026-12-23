import React, { useState } from 'react';
import { IconAlertTriangle, IconEdit, IconPackages, IconPlus, IconTrash } from '@tabler/icons-react';
import { usePos } from '../context/PosContext';
import { StokBahan } from '../types/pos';
import { formatRupiah } from '../utils/format';
import { StatusBadge } from '../components/ui/StatusBadge';
import { SketchModal } from '../components/ui/SketchModal';

export const StokBahanPage: React.FC = () => {
  const { db, addBahan, updateBahan, restockBahan, deleteBahan } = usePos();
  const [onlyLowStock, setOnlyLowStock] = useState(false);
  const [actionError, setActionError] = useState<string | null>(null);

  // Restock Modal
  const [restockTarget, setRestockTarget] = useState<StokBahan | null>(null);
  const [restockQty, setRestockQty] = useState('500');
  const [restockPrice, setRestockPrice] = useState('');

  // Add/Edit Ingredient Modal
  const [bahanModalOpen, setBahanModalOpen] = useState(false);
  const [editingBahan, setEditingBahan] = useState<StokBahan | null>(null);
  const [namaBahan, setNamaBahan] = useState('');
  const [satuan, setSatuan] = useState('gram');
  const [jumlahAwal, setJumlahAwal] = useState('1000');
  const [stokMin, setStokMin] = useState('250');
  const [hargaBeli, setHargaBeli] = useState('150');

  const lowStockItems = db.stok_bahan.filter((b) => b.jumlah_stok <= b.stok_minimum);
  const visibleItems = onlyLowStock ? lowStockItems : db.stok_bahan;

  const openRestock = (bahan: StokBahan) => {
    setRestockTarget(bahan);
    setRestockQty('500');
    setRestockPrice(String(bahan.harga_beli));
  };

  const openCreateBahan = () => {
    setEditingBahan(null);
    setNamaBahan('');
    setSatuan('gram');
    setJumlahAwal('1000');
    setStokMin('250');
    setHargaBeli('150');
    setBahanModalOpen(true);
  };

  const openEditBahan = (b: StokBahan) => {
    setEditingBahan(b);
    setNamaBahan(b.nama_bahan);
    setSatuan(b.satuan);
    setJumlahAwal(String(b.jumlah_stok));
    setStokMin(String(b.stok_minimum));
    setHargaBeli(String(b.harga_beli));
    setBahanModalOpen(true);
  };

  const handleRestockSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!restockTarget) return;
    const qty = Number.parseFloat(restockQty) || 0;
    const price = Number.parseFloat(restockPrice);
    if (qty <= 0) return;
    setActionError(null);
    const res = await restockBahan(
      restockTarget.id_bahan,
      qty,
      Number.isFinite(price) && price > 0 ? price : undefined
    );
    if (!res.ok) {
      setActionError(res.error ?? 'Gagal menyimpan restock.');
      return;
    }
    setRestockTarget(null);
  };

  const handleSaveBahanSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!namaBahan.trim()) return;
    setActionError(null);

    const payload = {
      nama_bahan: namaBahan.trim(),
      satuan: satuan.trim() || 'gram',
      jumlah_stok: Number.parseFloat(jumlahAwal) || 0,
      stok_minimum: Number.parseFloat(stokMin) || 0,
      harga_beli: Number.parseFloat(hargaBeli) || 0,
    };

    const res = editingBahan
      ? await updateBahan({ id_bahan: editingBahan.id_bahan, ...payload })
      : await addBahan(payload);

    if (!res.ok) {
      setActionError(res.error ?? 'Gagal menyimpan bahan baku.');
      return;
    }
    setBahanModalOpen(false);
  };

  const handleDeleteBahan = async (b: StokBahan) => {
    setActionError(null);
    const res = await deleteBahan(b.id_bahan);
    if (!res.ok) {
      setActionError(res.error ?? 'Gagal menghapus bahan baku.');
    }
  };

  return (
    <div className="space-y-5">
      <div className="sketch-card flex flex-col gap-4 p-5 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-3xl leading-none text-[#292524]">Inventori & Stok Bahan Baku</h1>
          <p className="mt-1 text-sm text-[#57534E]">
            Saldo bahan berkurang otomatis saat pesanan berstatus Lunas dan memicu peringatan jika
            di bawah batas minimum.
          </p>
        </div>
        <button
          type="button"
          onClick={openCreateBahan}
          className="sketch-btn inline-flex min-h-11 items-center gap-1.5 bg-[#C2410C] px-4 py-2 text-xs font-bold text-white"
        >
          <IconPlus size={16} stroke={2} />
          <span>Tambah Bahan Baru</span>
        </button>
      </div>

      {actionError && (
        <div
          role="alert"
          className="sketch-card-flat border-[#B91C1C] bg-[#FEE2E2] px-4 py-3 text-xs font-semibold text-[#B91C1C]"
        >
          {actionError}
        </div>
      )}

      {lowStockItems.length > 0 && (
        <div
          role="alert"
          className="sketch-card-flat flex flex-col gap-3 border-[#B45309] bg-[#FEF3C7] p-4 sm:flex-row sm:items-center sm:justify-between"
        >
          <div className="flex items-start gap-2.5 text-[#B45309]">
            <IconAlertTriangle size={22} stroke={2} className="mt-0.5 shrink-0" />
            <div>
              <p className="text-sm font-bold text-[#292524]">
                Peringatan Stok Menipis ({lowStockItems.length} bahan)
              </p>
              <p className="text-xs text-[#57534E]">
                {lowStockItems.map((i) => `${i.nama_bahan} (${i.jumlah_stok} ${i.satuan})`).join(', ')}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => setOnlyLowStock((prev) => !prev)}
            className="sketch-btn min-h-11 shrink-0 bg-white px-3.5 py-2 text-xs font-bold text-[#292524]"
          >
            {onlyLowStock ? 'Tampilkan Semua Bahan' : 'Fokus Bahan Menipis'}
          </button>
        </div>
      )}

      {/* Responsive cards on phone & tablet portrait, clean table on lg+ */}
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:hidden">
        {visibleItems.map((b) => {
          const isLow = b.jumlah_stok <= b.stok_minimum;
          return (
            <article key={b.id_bahan} className="sketch-card p-4 space-y-2.5">
              <div className="flex items-start justify-between gap-2">
                <div>
                  <h2 className="text-xl text-[#292524]">{b.nama_bahan}</h2>
                  <p className="text-xs text-[#57534E]">
                    Harga beli: {formatRupiah(b.harga_beli)} / {b.satuan}
                  </p>
                </div>
                <StatusBadge
                  status={isLow ? 'stok_menipis' : 'tersedia'}
                  customLabel={isLow ? 'Stok Menipis' : 'Aman'}
                />
              </div>
              <div className="flex justify-between text-sm">
                <span className="text-[#57534E]">Saldo saat ini:</span>
                <strong className="tabular-nums">
                  {b.jumlah_stok} {b.satuan}
                </strong>
              </div>
              <div className="flex justify-between text-xs text-[#57534E]">
                <span>Batas minimum:</span>
                <span className="tabular-nums">
                  {b.stok_minimum} {b.satuan}
                </span>
              </div>
              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={() => openRestock(b)}
                  className="sketch-btn flex min-h-11 flex-1 items-center justify-center gap-1.5 bg-[#F3EDE2] px-3 py-2 text-xs font-bold text-[#292524]"
                >
                  <IconPackages size={16} stroke={1.85} />
                  <span>Restock</span>
                </button>
                <button
                  type="button"
                  onClick={() => openEditBahan(b)}
                  aria-label={`Ubah ${b.nama_bahan}`}
                  className="sketch-btn flex h-11 w-11 items-center justify-center bg-white text-[#292524]"
                >
                  <IconEdit size={16} stroke={1.85} />
                </button>
                <button
                  type="button"
                  onClick={() => void handleDeleteBahan(b)}
                  aria-label={`Hapus ${b.nama_bahan}`}
                  className="sketch-btn flex h-11 w-11 items-center justify-center bg-[#FEE2E2] text-[#B91C1C]"
                >
                  <IconTrash size={16} stroke={1.85} />
                </button>
              </div>
            </article>
          );
        })}
      </div>

      <div className="hidden lg:block sketch-card overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full border-collapse text-left text-sm">
            <thead>
              <tr className="border-b-2 border-[#292524] bg-[#F3EDE2] text-xs uppercase tracking-wide text-[#292524]">
                <th className="px-4 py-3 font-bold">Nama Bahan</th>
                <th className="px-4 py-3 font-bold">Saldo Stok</th>
                <th className="px-4 py-3 font-bold">Batas Minimum</th>
                <th className="px-4 py-3 font-bold">Harga Beli / Satuan</th>
                <th className="px-4 py-3 font-bold">Status</th>
                <th className="px-4 py-3 text-right font-bold">Aksi</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#292524]/25">
              {visibleItems.map((b) => {
                const isLow = b.jumlah_stok <= b.stok_minimum;
                return (
                  <tr key={b.id_bahan} className="hover:bg-[#FAF7F2]">
                    <td className="px-4 py-3 font-bold text-[#292524]">{b.nama_bahan}</td>
                    <td className="px-4 py-3 font-extrabold tabular-nums text-[#292524]">
                      {b.jumlah_stok} {b.satuan}
                    </td>
                    <td className="px-4 py-3 tabular-nums text-[#57534E]">
                      {b.stok_minimum} {b.satuan}
                    </td>
                    <td className="px-4 py-3 tabular-nums text-[#57534E]">
                      {formatRupiah(b.harga_beli)} / {b.satuan}
                    </td>
                    <td className="px-4 py-3">
                      <StatusBadge
                        status={isLow ? 'stok_menipis' : 'tersedia'}
                        customLabel={isLow ? 'Stok Menipis' : 'Aman'}
                      />
                    </td>
                    <td className="px-4 py-3 text-right">
                      <div className="inline-flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() => openRestock(b)}
                          className="sketch-btn inline-flex min-h-11 items-center gap-1.5 bg-[#F3EDE2] px-3 py-1.5 text-xs font-bold text-[#292524]"
                        >
                          <IconPlus size={15} stroke={2} />
                          <span>Restock</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => openEditBahan(b)}
                          aria-label={`Ubah ${b.nama_bahan}`}
                          className="sketch-btn inline-flex h-11 w-11 items-center justify-center bg-white text-[#292524]"
                        >
                          <IconEdit size={15} stroke={1.85} />
                        </button>
                        <button
                          type="button"
                          onClick={() => void handleDeleteBahan(b)}
                          aria-label={`Hapus ${b.nama_bahan}`}
                          className="sketch-btn inline-flex h-11 w-11 items-center justify-center bg-[#FEE2E2] text-[#B91C1C]"
                        >
                          <IconTrash size={15} stroke={1.85} />
                        </button>
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>

      {/* Restock Modal */}
      <SketchModal
        open={restockTarget !== null}
        onClose={() => setRestockTarget(null)}
        title={`Restock: ${restockTarget?.nama_bahan ?? ''}`}
        subtitle={`Saldo saat ini: ${restockTarget?.jumlah_stok ?? 0} ${
          restockTarget?.satuan ?? ''
        }`}
        maxWidthClass="max-w-md"
      >
        <form onSubmit={(e) => void handleRestockSubmit(e)} className="space-y-4">
          <div>
            <label htmlFor="restock-qty" className="mb-1 block text-sm font-semibold">
              Jumlah Stok Masuk ({restockTarget?.satuan})
            </label>
            <input
              id="restock-qty"
              type="number"
              min={0.1}
              step={0.1}
              required
              value={restockQty}
              onChange={(e) => setRestockQty(e.target.value)}
              className="sketch-input min-h-11 w-full px-3.5 py-2 text-sm font-bold tabular-nums"
            />
          </div>
          <div>
            <label htmlFor="restock-price" className="mb-1 block text-sm font-semibold">
              Pembaruan Harga Beli per {restockTarget?.satuan} (Rp)
            </label>
            <input
              id="restock-price"
              type="number"
              min={0}
              value={restockPrice}
              onChange={(e) => setRestockPrice(e.target.value)}
              className="sketch-input min-h-11 w-full px-3.5 py-2 text-sm tabular-nums"
            />
          </div>
          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setRestockTarget(null)}
              className="sketch-btn min-h-11 bg-white px-4 py-2 text-sm font-semibold"
            >
              Batal
            </button>
            <button
              type="submit"
              className="sketch-btn min-h-11 bg-[#15803D] px-4 py-2 text-sm font-bold text-white"
            >
              Simpan Stok Masuk
            </button>
          </div>
        </form>
      </SketchModal>

      {/* Add/Edit Bahan Modal */}
      <SketchModal
        open={bahanModalOpen}
        onClose={() => setBahanModalOpen(false)}
        title={editingBahan ? `Ubah Bahan: ${editingBahan.nama_bahan}` : 'Tambah Bahan Baku Baru'}
        maxWidthClass="max-w-md"
      >
        <form onSubmit={(e) => void handleSaveBahanSubmit(e)} className="space-y-3.5">
          <div>
            <label htmlFor="bahan-nama" className="mb-1 block text-sm font-semibold">
              Nama Bahan
            </label>
            <input
              id="bahan-nama"
              type="text"
              required
              value={namaBahan}
              onChange={(e) => setNamaBahan(e.target.value)}
              placeholder="Contoh: Sirup Hazelnut"
              className="sketch-input min-h-11 w-full px-3.5 py-2 text-sm"
            />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label htmlFor="bahan-satuan" className="mb-1 block text-sm font-semibold">
                Satuan
              </label>
              <select
                id="bahan-satuan"
                value={satuan}
                onChange={(e) => setSatuan(e.target.value)}
                className="sketch-input min-h-11 w-full px-3 py-2 text-sm"
              >
                <option value="gram">gram</option>
                <option value="ml">ml</option>
                <option value="pcs">pcs</option>
                <option value="kg">kg</option>
              </select>
            </div>
            <div>
              <label htmlFor="bahan-awal" className="mb-1 block text-sm font-semibold">
                {editingBahan ? 'Saldo Stok' : 'Stok Awal'}
              </label>
              <input
                id="bahan-awal"
                type="number"
                min={0}
                step={0.1}
                required
                value={jumlahAwal}
                onChange={(e) => setJumlahAwal(e.target.value)}
                className="sketch-input min-h-11 w-full px-3 py-2 text-sm tabular-nums"
              />
            </div>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label htmlFor="bahan-min" className="mb-1 block text-sm font-semibold">
                Stok Minimum
              </label>
              <input
                id="bahan-min"
                type="number"
                min={0}
                step={0.1}
                required
                value={stokMin}
                onChange={(e) => setStokMin(e.target.value)}
                className="sketch-input min-h-11 w-full px-3 py-2 text-sm tabular-nums"
              />
            </div>
            <div>
              <label htmlFor="bahan-harga" className="mb-1 block text-sm font-semibold">
                Harga Beli / Satuan
              </label>
              <input
                id="bahan-harga"
                type="number"
                min={0}
                required
                value={hargaBeli}
                onChange={(e) => setHargaBeli(e.target.value)}
                className="sketch-input min-h-11 w-full px-3 py-2 text-sm tabular-nums"
              />
            </div>
          </div>
          <div className="flex justify-end gap-2 pt-1">
            <button
              type="button"
              onClick={() => setBahanModalOpen(false)}
              className="sketch-btn min-h-11 bg-white px-4 py-2 text-sm font-semibold"
            >
              Batal
            </button>
            <button
              type="submit"
              className="sketch-btn min-h-11 bg-[#C2410C] px-4 py-2 text-sm font-bold text-white"
            >
              Simpan Bahan
            </button>
          </div>
        </form>
      </SketchModal>
    </div>
  );
};
