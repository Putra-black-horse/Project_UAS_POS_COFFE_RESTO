import React, { useState } from 'react';
import {
  IconBook,
  IconEdit,
  IconPlus,
  IconToolsKitchen2,
  IconTrash,
} from '@tabler/icons-react';
import { usePos } from '../context/PosContext';
import { KategoriMenu, MenuItem } from '../types/pos';
import { formatRupiah } from '../utils/format';
import { StatusBadge } from '../components/ui/StatusBadge';
import { SketchModal } from '../components/ui/SketchModal';

export const MenuResepPage: React.FC = () => {
  const {
    db,
    addKategori,
    updateKategori,
    deleteKategori,
    addMenu,
    updateMenu,
    toggleMenuStatus,
    deleteMenu,
    saveMenuRecipes,
  } = usePos();

  const [selectedKatId, setSelectedKatId] = useState<number | 'all'>('all');
  const [actionError, setActionError] = useState<string | null>(null);

  // Add/Edit Menu Modal
  const [menuModalOpen, setMenuModalOpen] = useState(false);
  const [editingMenu, setEditingMenu] = useState<MenuItem | null>(null);
  const [namaMenu, setNamaMenu] = useState('');
  const [idKategori, setIdKategori] = useState<number>(db.kategori_menu[0]?.id_kategori ?? 1);
  const [harga, setHarga] = useState('25000');
  const [deskripsi, setDeskripsi] = useState('');

  // Add/Edit Category Modal
  const [katModalOpen, setKatModalOpen] = useState(false);
  const [editingKat, setEditingKat] = useState<KategoriMenu | null>(null);
  const [namaKat, setNamaKat] = useState('');
  const [deskKat, setDeskKat] = useState('');

  // Recipe Modal
  const [recipeMenu, setRecipeMenu] = useState<MenuItem | null>(null);
  const [recipeRows, setRecipeRows] = useState<Array<{ id_bahan: number; takaran: number }>>([]);

  const visibleMenus = db.menu.filter(
    (m) => selectedKatId === 'all' || m.id_kategori === selectedKatId
  );

  const computeHpp = (menuId: number): number => {
    return db.resep
      .filter((r) => r.id_menu === menuId)
      .reduce((sum, r) => {
        const bahan = db.stok_bahan.find((b) => b.id_bahan === r.id_bahan);
        return sum + (bahan ? bahan.harga_beli * r.takaran : 0);
      }, 0);
  };

  const openCreateMenu = () => {
    setEditingMenu(null);
    setNamaMenu('');
    setIdKategori(db.kategori_menu[0]?.id_kategori ?? 1);
    setHarga('25000');
    setDeskripsi('');
    setMenuModalOpen(true);
  };

  const openEditMenu = (item: MenuItem) => {
    setEditingMenu(item);
    setNamaMenu(item.nama_menu);
    setIdKategori(item.id_kategori);
    setHarga(String(item.harga));
    setDeskripsi(item.deskripsi ?? '');
    setMenuModalOpen(true);
  };

  const handleSaveMenu = async (e: React.FormEvent) => {
    e.preventDefault();
    const numericPrice = Number.parseFloat(harga) || 0;
    if (!namaMenu.trim() || numericPrice <= 0) return;

    setActionError(null);
    const res = editingMenu
      ? await updateMenu({
          ...editingMenu,
          nama_menu: namaMenu.trim(),
          id_kategori: idKategori,
          harga: numericPrice,
          deskripsi: deskripsi.trim() || null,
        })
      : await addMenu({
          nama_menu: namaMenu.trim(),
          id_kategori: idKategori,
          harga: numericPrice,
          deskripsi: deskripsi.trim() || null,
          status: 'tersedia',
        });

    if (!res.ok) {
      setActionError(res.error ?? 'Gagal menyimpan menu.');
      return;
    }
    setMenuModalOpen(false);
  };

  const handleDeleteMenu = async (item: MenuItem) => {
    setActionError(null);
    const res = await deleteMenu(item.id_menu);
    if (!res.ok) {
      setActionError(res.error ?? 'Gagal menghapus menu.');
    }
  };

  const openCreateCategory = () => {
    setEditingKat(null);
    setNamaKat('');
    setDeskKat('');
    setKatModalOpen(true);
  };

  const openEditCategory = (kat: KategoriMenu) => {
    setEditingKat(kat);
    setNamaKat(kat.nama_kategori);
    setDeskKat(kat.deskripsi ?? '');
    setKatModalOpen(true);
  };

  const handleSaveCategory = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!namaKat.trim()) return;
    setActionError(null);
    const res = editingKat
      ? await updateKategori(editingKat.id_kategori, namaKat, deskKat)
      : await addKategori(namaKat, deskKat);
    if (!res.ok) {
      setActionError(res.error ?? 'Gagal menyimpan kategori.');
      return;
    }
    setNamaKat('');
    setDeskKat('');
    setEditingKat(null);
    setKatModalOpen(false);
  };

  const handleDeleteCategory = async (kat: KategoriMenu) => {
    setActionError(null);
    const res = await deleteKategori(kat.id_kategori);
    if (!res.ok) {
      setActionError(res.error ?? 'Gagal menghapus kategori.');
    } else if (selectedKatId === kat.id_kategori) {
      setSelectedKatId('all');
    }
  };

  const openRecipeEditor = (item: MenuItem) => {
    setRecipeMenu(item);
    const existing = db.resep
      .filter((r) => r.id_menu === item.id_menu)
      .map((r) => ({ id_bahan: r.id_bahan, takaran: r.takaran }));
    setRecipeRows(
      existing.length > 0
        ? existing
        : [{ id_bahan: db.stok_bahan[0]?.id_bahan ?? 1, takaran: 10 }]
    );
  };

  const handleSaveRecipe = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!recipeMenu) return;
    setActionError(null);
    const res = await saveMenuRecipes(recipeMenu.id_menu, recipeRows);
    if (!res.ok) {
      setActionError(res.error ?? 'Gagal menyimpan resep.');
      return;
    }
    setRecipeMenu(null);
  };

  const draftRecipeHpp = recipeRows.reduce((sum, row) => {
    const b = db.stok_bahan.find((x) => x.id_bahan === row.id_bahan);
    return sum + (b ? b.harga_beli * row.takaran : 0);
  }, 0);

  return (
    <div className="space-y-5">
      <div className="sketch-card flex flex-col gap-4 p-5 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-3xl leading-none text-[#292524]">Menu, Kategori & Resep Bahan</h1>
          <p className="mt-1 text-sm text-[#57534E]">
            Atur harga jual, status ketersediaan, serta takaran bahan baku per porsi menu.
          </p>
        </div>

        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={openCreateCategory}
            className="sketch-btn inline-flex min-h-11 items-center gap-1.5 bg-white px-4 py-2 text-xs font-bold text-[#292524]"
          >
            <IconPlus size={16} stroke={2} />
            <span>Kelola / Tambah Kategori</span>
          </button>
          <button
            type="button"
            onClick={openCreateMenu}
            className="sketch-btn inline-flex min-h-11 items-center gap-1.5 bg-[#C2410C] px-4 py-2 text-xs font-bold text-white"
          >
            <IconPlus size={16} stroke={2} />
            <span>Tambah Menu</span>
          </button>
        </div>
      </div>

      {actionError && (
        <div
          role="alert"
          className="sketch-card-flat border-[#B91C1C] bg-[#FEE2E2] px-4 py-3 text-xs font-semibold text-[#B91C1C]"
        >
          {actionError}
        </div>
      )}

      {/* Category Filter + Edit/Delete */}
      <div className="flex flex-wrap items-center gap-2">
        <button
          type="button"
          onClick={() => setSelectedKatId('all')}
          className={`min-h-11 rounded-[10px_4px_10px_4px] border-2 border-[#292524] px-3.5 py-2 text-xs font-bold ${
            selectedKatId === 'all' ? 'bg-[#292524] text-white' : 'bg-white text-[#292524]'
          }`}
        >
          Semua Kategori ({db.menu.length})
        </button>
        {db.kategori_menu.map((kat) => (
          <div key={kat.id_kategori} className="inline-flex items-center gap-1">
            <button
              type="button"
              onClick={() => setSelectedKatId(kat.id_kategori)}
              className={`min-h-11 rounded-[10px_4px_10px_4px] border-2 border-[#292524] px-3.5 py-2 text-xs font-bold ${
                selectedKatId === kat.id_kategori
                  ? 'bg-[#292524] text-white'
                  : 'bg-white text-[#292524]'
              }`}
            >
              {kat.nama_kategori}
            </button>
            <button
              type="button"
              onClick={() => openEditCategory(kat)}
              aria-label={`Ubah kategori ${kat.nama_kategori}`}
              className="flex h-11 w-11 items-center justify-center rounded-[8px_3px_8px_3px] border-2 border-[#292524] bg-white text-[#292524]"
            >
              <IconEdit size={14} stroke={1.85} />
            </button>
          </div>
        ))}
      </div>

      {/* Menu & Recipe Cards */}
      <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
        {visibleMenus.map((item) => {
          const kat = db.kategori_menu.find((k) => k.id_kategori === item.id_kategori);
          const itemRecipes = db.resep.filter((r) => r.id_menu === item.id_menu);
          const hpp = computeHpp(item.id_menu);
          const margin = item.harga - hpp;

          return (
            <article key={item.id_menu} className="sketch-card flex flex-col justify-between p-4">
              <div>
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <span className="text-xs font-semibold text-[#57534E]">
                      {kat?.nama_kategori ?? 'Tanpa Kategori'}
                    </span>
                    <h2 className="text-2xl leading-tight text-[#292524]">{item.nama_menu}</h2>
                  </div>
                  <StatusBadge status={item.status} />
                </div>

                <div className="mt-2 flex flex-wrap items-baseline gap-3">
                  <span className="text-lg font-extrabold tabular-nums text-[#C2410C]">
                    {formatRupiah(item.harga)}
                  </span>
                  <span className="text-xs tabular-nums text-[#57534E]">
                    Est. HPP: {formatRupiah(hpp)} | Margin: {formatRupiah(margin)}
                  </span>
                </div>

                {item.deskripsi && (
                  <p className="mt-2 text-xs text-[#57534E]">{item.deskripsi}</p>
                )}

                <div className="mt-3 rounded-[10px_4px_10px_4px] border border-[#292524] bg-[#FAF7F2] p-3">
                  <p className="mb-1.5 flex items-center gap-1.5 text-xs font-bold text-[#292524]">
                    <IconBook size={14} stroke={1.85} />
                    <span>Komposisi Resep ({itemRecipes.length} bahan)</span>
                  </p>
                  {itemRecipes.length === 0 ? (
                    <p className="text-xs text-[#B45309]">
                      Belum ada resep tertaut. Stok tidak akan terpotong otomatis.
                    </p>
                  ) : (
                    <ul className="space-y-1 text-xs text-[#57534E]">
                      {itemRecipes.map((r) => {
                        const bahan = db.stok_bahan.find((b) => b.id_bahan === r.id_bahan);
                        return (
                          <li key={r.id_resep} className="flex justify-between">
                            <span>{bahan?.nama_bahan ?? `Bahan #${r.id_bahan}`}</span>
                            <span className="font-semibold tabular-nums text-[#292524]">
                              {r.takaran} {bahan?.satuan ?? ''}
                            </span>
                          </li>
                        );
                      })}
                    </ul>
                  )}
                </div>
              </div>

              <div className="mt-4 flex flex-wrap gap-2 border-t border-dashed border-[#292524] pt-3">
                <button
                  type="button"
                  onClick={() => openRecipeEditor(item)}
                  className="sketch-btn inline-flex min-h-11 flex-1 items-center justify-center gap-1.5 bg-[#F3EDE2] px-3 py-2 text-xs font-bold text-[#292524]"
                >
                  <IconToolsKitchen2 size={15} stroke={1.85} />
                  <span>Atur Resep</span>
                </button>
                <button
                  type="button"
                  onClick={() => openEditMenu(item)}
                  aria-label={`Ubah ${item.nama_menu}`}
                  className="sketch-btn inline-flex min-h-11 w-11 items-center justify-center bg-white text-xs font-bold text-[#292524]"
                >
                  <IconEdit size={16} stroke={1.85} />
                </button>
                <button
                  type="button"
                  onClick={() => void handleDeleteMenu(item)}
                  aria-label={`Hapus ${item.nama_menu}`}
                  className="sketch-btn inline-flex min-h-11 w-11 items-center justify-center bg-[#FEE2E2] text-xs font-bold text-[#B91C1C]"
                >
                  <IconTrash size={16} stroke={1.85} />
                </button>
                <button
                  type="button"
                  onClick={() => void toggleMenuStatus(item.id_menu)}
                  className={`sketch-btn min-h-11 px-3 py-2 text-xs font-bold ${
                    item.status === 'tersedia'
                      ? 'bg-[#FEE2E2] text-[#B91C1C]'
                      : 'bg-[#DCFCE7] text-[#15803D]'
                  }`}
                >
                  {item.status === 'tersedia' ? 'Tandai Habis' : 'Aktifkan'}
                </button>
              </div>
            </article>
          );
        })}
      </div>

      {/* Add/Edit Menu Modal */}
      <SketchModal
        open={menuModalOpen}
        onClose={() => setMenuModalOpen(false)}
        title={editingMenu ? `Ubah Menu: ${editingMenu.nama_menu}` : 'Tambah Item Menu Baru'}
        maxWidthClass="max-w-md"
      >
        <form onSubmit={(e) => void handleSaveMenu(e)} className="space-y-3.5">
          <div>
            <label htmlFor="menu-nama" className="mb-1 block text-sm font-semibold">
              Nama Menu
            </label>
            <input
              id="menu-nama"
              type="text"
              required
              value={namaMenu}
              onChange={(e) => setNamaMenu(e.target.value)}
              placeholder="Contoh: Caramel Macchiato"
              className="sketch-input min-h-11 w-full px-3.5 py-2 text-sm"
            />
          </div>
          <div>
            <label htmlFor="menu-kategori" className="mb-1 block text-sm font-semibold">
              Kategori
            </label>
            <select
              id="menu-kategori"
              value={idKategori}
              onChange={(e) => setIdKategori(Number(e.target.value))}
              className="sketch-input min-h-11 w-full px-3.5 py-2 text-sm"
            >
              {db.kategori_menu.map((k) => (
                <option key={k.id_kategori} value={k.id_kategori}>
                  {k.nama_kategori}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label htmlFor="menu-harga" className="mb-1 block text-sm font-semibold">
              Harga Jual (Rp)
            </label>
            <input
              id="menu-harga"
              type="number"
              min={1000}
              step={500}
              required
              value={harga}
              onChange={(e) => setHarga(e.target.value)}
              className="sketch-input min-h-11 w-full px-3.5 py-2 text-sm tabular-nums"
            />
          </div>
          <div>
            <label htmlFor="menu-desk" className="mb-1 block text-sm font-semibold">
              Deskripsi Singkat
            </label>
            <textarea
              id="menu-desk"
              rows={2}
              value={deskripsi}
              onChange={(e) => setDeskripsi(e.target.value)}
              placeholder="Catatan rasa atau penyajian menu"
              className="sketch-input w-full px-3.5 py-2 text-sm"
            />
          </div>
          <div className="flex justify-end gap-2 pt-1">
            <button
              type="button"
              onClick={() => setMenuModalOpen(false)}
              className="sketch-btn min-h-11 bg-white px-4 py-2 text-sm font-semibold"
            >
              Batal
            </button>
            <button
              type="submit"
              className="sketch-btn min-h-11 bg-[#C2410C] px-4 py-2 text-sm font-bold text-white"
            >
              Simpan Menu
            </button>
          </div>
        </form>
      </SketchModal>

      {/* Add/Edit Category Modal */}
      <SketchModal
        open={katModalOpen}
        onClose={() => setKatModalOpen(false)}
        title={editingKat ? `Ubah Kategori: ${editingKat.nama_kategori}` : 'Tambah Kategori Menu'}
        maxWidthClass="max-w-md"
      >
        <form onSubmit={(e) => void handleSaveCategory(e)} className="space-y-3.5">
          <div>
            <label htmlFor="kat-nama" className="mb-1 block text-sm font-semibold">
              Nama Kategori
            </label>
            <input
              id="kat-nama"
              type="text"
              required
              value={namaKat}
              onChange={(e) => setNamaKat(e.target.value)}
              placeholder="Contoh: Signature Mocktail"
              className="sketch-input min-h-11 w-full px-3.5 py-2 text-sm"
            />
          </div>
          <div>
            <label htmlFor="kat-desk" className="mb-1 block text-sm font-semibold">
              Deskripsi
            </label>
            <input
              id="kat-desk"
              type="text"
              value={deskKat}
              onChange={(e) => setDeskKat(e.target.value)}
              placeholder="Keterangan singkat kategori"
              className="sketch-input min-h-11 w-full px-3.5 py-2 text-sm"
            />
          </div>
          <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
            {editingKat ? (
              <button
                type="button"
                onClick={async () => {
                  await handleDeleteCategory(editingKat);
                  setKatModalOpen(false);
                }}
                className="sketch-btn inline-flex min-h-11 items-center gap-1.5 bg-[#FEE2E2] px-3 py-2 text-xs font-bold text-[#B91C1C]"
              >
                <IconTrash size={15} stroke={1.85} />
                <span>Hapus Kategori</span>
              </button>
            ) : (
              <span />
            )}
            <div className="flex gap-2">
              <button
                type="button"
                onClick={() => setKatModalOpen(false)}
                className="sketch-btn min-h-11 bg-white px-4 py-2 text-sm font-semibold"
              >
                Batal
              </button>
              <button
                type="submit"
                className="sketch-btn min-h-11 bg-[#C2410C] px-4 py-2 text-sm font-bold text-white"
              >
                Simpan Kategori
              </button>
            </div>
          </div>
        </form>
      </SketchModal>

      {/* Recipe Mapping Modal */}
      <SketchModal
        open={recipeMenu !== null}
        onClose={() => setRecipeMenu(null)}
        title={`Konfigurasi Resep: ${recipeMenu?.nama_menu ?? ''}`}
        subtitle="Takaran bahan di bawah otomatis dipotong dari stok saat transaksi Lunas"
        maxWidthClass="max-w-lg"
      >
        <form onSubmit={(e) => void handleSaveRecipe(e)} className="space-y-4">
          <div className="space-y-2.5">
            {recipeRows.map((row, idx) => {
              const bahan = db.stok_bahan.find((b) => b.id_bahan === row.id_bahan);
              return (
                <div
                  key={idx}
                  className="flex flex-col gap-2 rounded-[10px_4px_10px_4px] border-2 border-[#292524] bg-white p-3 sm:flex-row sm:items-center"
                >
                  <select
                    aria-label="Pilih bahan baku"
                    value={row.id_bahan}
                    onChange={(e) => {
                      const id_bahan = Number(e.target.value);
                      setRecipeRows((prev) =>
                        prev.map((r, i) => (i === idx ? { ...r, id_bahan } : r))
                      );
                    }}
                    className="sketch-input min-h-11 flex-1 px-3 py-2 text-xs font-semibold"
                  >
                    {db.stok_bahan.map((b) => (
                      <option key={b.id_bahan} value={b.id_bahan}>
                        {b.nama_bahan} ({b.satuan})
                      </option>
                    ))}
                  </select>

                  <div className="flex items-center gap-2">
                    <input
                      type="number"
                      min={0.1}
                      step={0.1}
                      aria-label="Takaran bahan"
                      value={row.takaran}
                      onChange={(e) => {
                        const takaran = Number.parseFloat(e.target.value) || 0;
                        setRecipeRows((prev) =>
                          prev.map((r, i) => (i === idx ? { ...r, takaran } : r))
                        );
                      }}
                      className="sketch-input min-h-11 w-24 px-2.5 py-2 text-xs font-bold tabular-nums"
                    />
                    <span className="min-w-10 text-xs text-[#57534E]">
                      {bahan?.satuan ?? ''}
                    </span>
                    <button
                      type="button"
                      onClick={() =>
                        setRecipeRows((prev) => prev.filter((_, i) => i !== idx))
                      }
                      aria-label="Hapus baris resep"
                      className="flex h-11 w-11 items-center justify-center rounded-md border border-[#292524] bg-[#FEE2E2] text-[#B91C1C]"
                    >
                      <IconTrash size={16} stroke={1.85} />
                    </button>
                  </div>
                </div>
              );
            })}
          </div>

          <button
            type="button"
            onClick={() =>
              setRecipeRows((prev) => [
                ...prev,
                { id_bahan: db.stok_bahan[0]?.id_bahan ?? 1, takaran: 10 },
              ])
            }
            className="sketch-btn inline-flex min-h-11 items-center gap-1.5 bg-[#FAF7F2] px-3.5 py-2 text-xs font-bold text-[#292524]"
          >
            <IconPlus size={15} stroke={2} />
            <span>Tambah Baris Bahan</span>
          </button>

          <div className="rounded-[10px_4px_10px_4px] border border-[#292524] bg-[#F3EDE2] p-3 text-xs flex justify-between">
            <span>Estimasi HPP Bahan per Porsi:</span>
            <strong className="tabular-nums text-[#292524]">
              {formatRupiah(draftRecipeHpp)}
            </strong>
          </div>

          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setRecipeMenu(null)}
              className="sketch-btn min-h-11 bg-white px-4 py-2 text-sm font-semibold"
            >
              Batal
            </button>
            <button
              type="submit"
              className="sketch-btn min-h-11 bg-[#C2410C] px-4 py-2 text-sm font-bold text-white"
            >
              Simpan Resep
            </button>
          </div>
        </form>
      </SketchModal>
    </div>
  );
};
