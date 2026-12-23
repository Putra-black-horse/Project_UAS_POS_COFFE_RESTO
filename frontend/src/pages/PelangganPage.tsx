import React, { useMemo, useState } from 'react';
import {
  IconEdit,
  IconMail,
  IconMapPin,
  IconPhone,
  IconPlus,
  IconSearch,
  IconTrash,
  IconUser,
} from '@tabler/icons-react';
import { usePos } from '../context/PosContext';
import { Pelanggan } from '../types/pos';
import { formatRupiah } from '../utils/format';
import { SketchModal } from '../components/ui/SketchModal';
import { ViewState } from '../components/ui/ViewState';

export const PelangganPage: React.FC = () => {
  const { db, addPelanggan, updatePelanggan, deletePelanggan } = usePos();
  const [query, setQuery] = useState('');
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<Pelanggan | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);

  const [nama, setNama] = useState('');
  const [noTelepon, setNoTelepon] = useState('');
  const [email, setEmail] = useState('');
  const [alamat, setAlamat] = useState('');

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return db.pelanggan.filter(
      (p) =>
        !q ||
        p.nama.toLowerCase().includes(q) ||
        (p.no_telepon ?? '').toLowerCase().includes(q) ||
        (p.email ?? '').toLowerCase().includes(q)
    );
  }, [db.pelanggan, query]);

  const openCreate = () => {
    setEditing(null);
    setNama('');
    setNoTelepon('');
    setEmail('');
    setAlamat('');
    setModalOpen(true);
  };

  const openEdit = (p: Pelanggan) => {
    setEditing(p);
    setNama(p.nama);
    setNoTelepon(p.no_telepon ?? '');
    setEmail(p.email ?? '');
    setAlamat(p.alamat ?? '');
    setModalOpen(true);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!nama.trim()) return;
    setActionError(null);
    const res = editing
      ? await updatePelanggan({
          id_pelanggan: editing.id_pelanggan,
          nama: nama.trim(),
          no_telepon: noTelepon.trim() || null,
          email: email.trim() || null,
          alamat: alamat.trim() || null,
        })
      : await addPelanggan({
          nama: nama.trim(),
          no_telepon: noTelepon.trim() || null,
          email: email.trim() || null,
          alamat: alamat.trim() || null,
        });
    if (!res.ok) {
      setActionError(res.error ?? 'Gagal menyimpan data pelanggan.');
      return;
    }
    setModalOpen(false);
  };

  const handleDelete = async (p: Pelanggan) => {
    setActionError(null);
    const res = await deletePelanggan(p.id_pelanggan);
    if (!res.ok) {
      setActionError(res.error ?? 'Gagal menghapus data pelanggan.');
    }
  };

  return (
    <div className="space-y-5">
      <div className="sketch-card flex flex-col gap-4 p-5 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-3xl leading-none text-[#292524]">Direktori Pelanggan</h1>
          <p className="mt-1 text-sm text-[#57534E]">
            Catat profil pelanggan tetap untuk transaksi dine-in maupun takeaway berulang.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <div className="relative w-full sm:w-64">
            <IconSearch
              size={18}
              stroke={1.85}
              className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-[#57534E]"
            />
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Cari nama atau telepon..."
              aria-label="Cari pelanggan"
              className="sketch-input min-h-11 w-full py-2 pl-10 pr-3 text-sm"
            />
          </div>
          <button
            type="button"
            onClick={openCreate}
            className="sketch-btn inline-flex min-h-11 items-center gap-1.5 bg-[#C2410C] px-4 py-2 text-xs font-bold text-white"
          >
            <IconPlus size={16} stroke={2} />
            <span>Tambah Pelanggan</span>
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

      {filtered.length === 0 ? (
        <ViewState
          variant="empty"
          title="Data Pelanggan Kosong"
          description="Belum ada pelanggan yang cocok dengan pencarian atau belum ada data tercatat."
          actionLabel="Tambah Pelanggan Pertama"
          onAction={openCreate}
        />
      ) : (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
          {filtered.map((p) => {
            const customerOrders = db.pesanan.filter(
              (o) => o.id_pelanggan === p.id_pelanggan && o.status !== 'batal'
            );
            const totalSpend = customerOrders.reduce((s, o) => s + o.total, 0);

            return (
              <article key={p.id_pelanggan} className="sketch-card flex flex-col justify-between p-4">
                <div>
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex items-center gap-2.5 min-w-0">
                      <IconUser size={22} stroke={1.85} className="text-[#C2410C] shrink-0" />
                      <h2 className="truncate text-2xl leading-none text-[#292524]">{p.nama}</h2>
                    </div>
                    <div className="flex items-center gap-1.5 shrink-0">
                      <button
                        type="button"
                        onClick={() => openEdit(p)}
                        aria-label={`Ubah data ${p.nama}`}
                        className="sketch-btn flex h-11 w-11 items-center justify-center bg-white text-[#292524]"
                      >
                        <IconEdit size={16} stroke={1.85} />
                      </button>
                      <button
                        type="button"
                        onClick={() => void handleDelete(p)}
                        aria-label={`Hapus data ${p.nama}`}
                        className="sketch-btn flex h-11 w-11 items-center justify-center bg-[#FEE2E2] text-[#B91C1C]"
                      >
                        <IconTrash size={16} stroke={1.85} />
                      </button>
                    </div>
                  </div>

                  <div className="mt-3 space-y-1.5 text-xs text-[#57534E]">
                    <p className="flex items-center gap-2">
                      <IconPhone size={15} stroke={1.85} />
                      <span>{p.no_telepon ?? 'Belum ada nomor telepon'}</span>
                    </p>
                    <p className="flex items-center gap-2">
                      <IconMail size={15} stroke={1.85} />
                      <span>{p.email ?? 'Belum ada email'}</span>
                    </p>
                    <p className="flex items-start gap-2">
                      <IconMapPin size={15} stroke={1.85} className="mt-0.5 shrink-0" />
                      <span>{p.alamat ?? 'Alamat belum diisi'}</span>
                    </p>
                  </div>
                </div>

                <div className="mt-4 flex items-center justify-between border-t border-dashed border-[#292524] pt-3 text-xs">
                  <span className="font-semibold text-[#57534E]">
                    {customerOrders.length} transaksi tercatat
                  </span>
                  <strong className="tabular-nums text-[#292524]">
                    {formatRupiah(totalSpend)}
                  </strong>
                </div>
              </article>
            );
          })}
        </div>
      )}

      <SketchModal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editing ? `Ubah Pelanggan: ${editing.nama}` : 'Tambah Pelanggan Baru'}
        maxWidthClass="max-w-md"
      >
        <form onSubmit={(e) => void handleSubmit(e)} className="space-y-3.5">
          <div>
            <label htmlFor="pelanggan-nama" className="mb-1 block text-sm font-semibold">
              Nama Lengkap
            </label>
            <input
              id="pelanggan-nama"
              type="text"
              required
              value={nama}
              onChange={(e) => setNama(e.target.value)}
              placeholder="Contoh: Nama Pelanggan"
              className="sketch-input min-h-11 w-full px-3.5 py-2 text-sm"
            />
          </div>
          <div>
            <label htmlFor="pelanggan-telp" className="mb-1 block text-sm font-semibold">
              Nomor Telepon
            </label>
            <input
              id="pelanggan-telp"
              type="tel"
              value={noTelepon}
              onChange={(e) => setNoTelepon(e.target.value)}
              placeholder="08xx-xxxx-xxxx"
              className="sketch-input min-h-11 w-full px-3.5 py-2 text-sm"
            />
          </div>
          <div>
            <label htmlFor="pelanggan-email" className="mb-1 block text-sm font-semibold">
              Email
            </label>
            <input
              id="pelanggan-email"
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="email@contoh.id"
              className="sketch-input min-h-11 w-full px-3.5 py-2 text-sm"
            />
          </div>
          <div>
            <label htmlFor="pelanggan-alamat" className="mb-1 block text-sm font-semibold">
              Alamat
            </label>
            <textarea
              id="pelanggan-alamat"
              rows={2}
              value={alamat}
              onChange={(e) => setAlamat(e.target.value)}
              placeholder="Alamat pengiriman atau domisili"
              className="sketch-input w-full px-3.5 py-2 text-sm"
            />
          </div>
          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setModalOpen(false)}
              className="sketch-btn min-h-11 bg-white px-4 py-2 text-sm font-semibold"
            >
              Batal
            </button>
            <button
              type="submit"
              className="sketch-btn min-h-11 bg-[#C2410C] px-4 py-2 text-sm font-bold text-white"
            >
              Simpan Pelanggan
            </button>
          </div>
        </form>
      </SketchModal>
    </div>
  );
};
