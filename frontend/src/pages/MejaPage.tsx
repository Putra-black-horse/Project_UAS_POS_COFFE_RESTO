import React, { useState } from 'react';
import { IconArmchair, IconEdit, IconPlus, IconTrash, IconUsers } from '@tabler/icons-react';
import { usePos } from '../context/PosContext';
import { StatusBadge } from '../components/ui/StatusBadge';
import { SketchModal } from '../components/ui/SketchModal';
import { ViewState } from '../components/ui/ViewState';
import { Meja, StatusMeja } from '../types/pos';
import { formatRupiah } from '../utils/format';

export const MejaPage: React.FC = () => {
  const { db, addMeja, updateMeja, updateMejaStatus, deleteMeja } = usePos();
  const [filterStatus, setFilterStatus] = useState<'all' | StatusMeja>('all');
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<Meja | null>(null);
  const [nomorMeja, setNomorMeja] = useState('');
  const [kapasitas, setKapasitas] = useState('4');
  const [statusInput, setStatusInput] = useState<StatusMeja>('kosong');
  const [formError, setFormError] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);

  const filteredTables = db.meja.filter(
    (m) => filterStatus === 'all' || m.status === filterStatus
  );

  const countKosong = db.meja.filter((m) => m.status === 'kosong').length;
  const countTerisi = db.meja.filter((m) => m.status === 'terisi').length;
  const countReservasi = db.meja.filter((m) => m.status === 'reservasi').length;

  const openCreate = () => {
    setEditing(null);
    setNomorMeja('');
    setKapasitas('4');
    setStatusInput('kosong');
    setFormError(null);
    setModalOpen(true);
  };

  const openEdit = (meja: Meja) => {
    setEditing(meja);
    setNomorMeja(meja.nomor_meja);
    setKapasitas(String(meja.kapasitas));
    setStatusInput(meja.status);
    setFormError(null);
    setModalOpen(true);
  };

  const handleSaveSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const cap = Number.parseInt(kapasitas, 10);
    if (!Number.isFinite(cap) || cap < 1) {
      setFormError('Kapasitas kursi minimal 1 orang.');
      return;
    }

    const res = editing
      ? await updateMeja(editing.id_meja, {
          nomor_meja: nomorMeja,
          kapasitas: cap,
          status: statusInput,
        })
      : await addMeja(nomorMeja, cap);

    if (!res.ok) {
      setFormError(res.error ?? 'Gagal menyimpan meja.');
      return;
    }
    setModalOpen(false);
  };

  const handleDelete = async (meja: Meja) => {
    setActionError(null);
    const res = await deleteMeja(meja.id_meja);
    if (!res.ok) {
      setActionError(res.error ?? 'Gagal menghapus meja.');
    }
  };

  return (
    <div className="space-y-5">
      <div className="sketch-card flex flex-col gap-4 p-5 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-3xl leading-none text-[#292524]">Peta & Status Meja</h1>
          <p className="mt-1 text-sm text-[#57534E]">
            Pantau ketersediaan meja secara langsung atau kelola daftar meja di database MySQL.
          </p>
        </div>

        <button
          type="button"
          onClick={openCreate}
          className="sketch-btn inline-flex min-h-11 items-center justify-center gap-2 bg-[#C2410C] px-4 py-2 text-sm font-bold text-white"
        >
          <IconPlus size={18} stroke={2} />
          <span>Tambah Meja</span>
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

      {/* Filter Bar with real counts */}
      <div className="flex flex-wrap gap-2">
        {[
          { id: 'all', label: `Semua Meja (${db.meja.length})` },
          { id: 'kosong', label: `Kosong (${countKosong})` },
          { id: 'terisi', label: `Terisi (${countTerisi})` },
          { id: 'reservasi', label: `Reservasi (${countReservasi})` },
        ].map((tab) => {
          const active = filterStatus === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => setFilterStatus(tab.id as 'all' | StatusMeja)}
              className={`min-h-11 rounded-[10px_4px_10px_4px] border-2 border-[#292524] px-3.5 py-2 text-xs font-bold transition-colors ${
                active ? 'bg-[#292524] text-white' : 'bg-white text-[#292524] hover:bg-[#F3EDE2]'
              }`}
            >
              {tab.label}
            </button>
          );
        })}
      </div>

      {filteredTables.length === 0 ? (
        <ViewState
          variant="empty"
          title="Tidak Ada Meja pada Filter Ini"
          description="Tidak ada meja dengan status yang dipilih saat ini."
          actionLabel="Tampilkan Semua Meja"
          onAction={() => setFilterStatus('all')}
        />
      ) : (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
          {filteredTables.map((meja) => {
            const activeOrder = db.pesanan.find(
              (p) =>
                p.id_meja === meja.id_meja &&
                p.tipe === 'dine_in' &&
                (p.status === 'proses' || p.status === 'draft')
            );

            const cardBg =
              meja.status === 'terisi'
                ? 'bg-[#FEE2E2]'
                : meja.status === 'reservasi'
                  ? 'bg-[#FEF3C7]'
                  : 'bg-white';

            return (
              <article
                key={meja.id_meja}
                className={`sketch-card flex flex-col justify-between p-4 ${cardBg}`}
              >
                <div>
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <IconArmchair size={24} stroke={1.85} className="text-[#292524]" />
                      <h2 className="text-2xl leading-none text-[#292524]">
                        Meja {meja.nomor_meja}
                      </h2>
                    </div>
                    <StatusBadge status={meja.status} />
                  </div>

                  <p className="mt-2 inline-flex items-center gap-1.5 text-xs font-semibold text-[#57534E]">
                    <IconUsers size={15} stroke={1.85} />
                    <span>Kapasitas {meja.kapasitas} kursi</span>
                  </p>

                  {activeOrder && (
                    <div className="mt-3 rounded-[8px_3px_8px_3px] border border-[#292524] bg-white p-2.5 text-xs">
                      <p className="font-bold tabular-nums text-[#292524]">
                        Pesanan Aktif: {activeOrder.kode_pesanan}
                      </p>
                      <p className="mt-0.5 tabular-nums text-[#57534E]">
                        Total: {formatRupiah(activeOrder.total)}
                      </p>
                    </div>
                  )}
                </div>

                <div className="mt-4 space-y-2 border-t border-dashed border-[#292524] pt-3">
                  <div className="flex flex-wrap gap-2">
                    {meja.status === 'kosong' && (
                      <button
                        type="button"
                        onClick={() => void updateMejaStatus(meja.id_meja, 'reservasi')}
                        className="sketch-btn min-h-11 flex-1 bg-[#FAF7F2] px-3 py-1.5 text-xs font-bold text-[#292524]"
                      >
                        Tandai Reservasi
                      </button>
                    )}
                    {meja.status === 'reservasi' && (
                      <button
                        type="button"
                        onClick={() => void updateMejaStatus(meja.id_meja, 'kosong')}
                        className="sketch-btn min-h-11 flex-1 bg-white px-3 py-1.5 text-xs font-bold text-[#292524]"
                      >
                        Batalkan Reservasi
                      </button>
                    )}
                    {meja.status === 'terisi' && !activeOrder && (
                      <button
                        type="button"
                        onClick={() => void updateMejaStatus(meja.id_meja, 'kosong')}
                        className="sketch-btn min-h-11 flex-1 bg-white px-3 py-1.5 text-xs font-bold text-[#15803D]"
                      >
                        Kosongkan Meja
                      </button>
                    )}
                    {meja.status === 'terisi' && activeOrder && (
                      <p className="text-xs font-semibold text-[#B91C1C]">
                        Otomatis kosong setelah pesanan {activeOrder.kode_pesanan} selesai.
                      </p>
                    )}
                  </div>

                  <div className="flex justify-end gap-2">
                    <button
                      type="button"
                      onClick={() => openEdit(meja)}
                      aria-label={`Ubah Meja ${meja.nomor_meja}`}
                      className="sketch-btn flex h-11 w-11 items-center justify-center bg-white text-[#292524]"
                    >
                      <IconEdit size={16} stroke={1.85} />
                    </button>
                    <button
                      type="button"
                      onClick={() => void handleDelete(meja)}
                      aria-label={`Hapus Meja ${meja.nomor_meja}`}
                      className="sketch-btn flex h-11 w-11 items-center justify-center bg-[#FEE2E2] text-[#B91C1C]"
                    >
                      <IconTrash size={16} stroke={1.85} />
                    </button>
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      )}

      <SketchModal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editing ? `Ubah Meja ${editing.nomor_meja}` : 'Tambah Meja Baru'}
        subtitle="Nomor meja harus unik di seluruh denah kafe"
        maxWidthClass="max-w-md"
      >
        <form onSubmit={(e) => void handleSaveSubmit(e)} className="space-y-4">
          <div>
            <label htmlFor="meja-nomor" className="mb-1.5 block text-sm font-semibold">
              Nomor Meja
            </label>
            <input
              id="meja-nomor"
              type="text"
              required
              value={nomorMeja}
              onChange={(e) => setNomorMeja(e.target.value)}
              placeholder="Contoh: M09 atau VIP-1"
              className="sketch-input min-h-11 w-full px-3.5 py-2 text-sm"
            />
          </div>
          <div>
            <label htmlFor="meja-kapasitas" className="mb-1.5 block text-sm font-semibold">
              Kapasitas Kursi
            </label>
            <input
              id="meja-kapasitas"
              type="number"
              min={1}
              max={24}
              required
              value={kapasitas}
              onChange={(e) => setKapasitas(e.target.value)}
              className="sketch-input min-h-11 w-full px-3.5 py-2 text-sm tabular-nums"
            />
          </div>
          {editing && (
            <div>
              <label htmlFor="meja-status" className="mb-1.5 block text-sm font-semibold">
                Status Meja
              </label>
              <select
                id="meja-status"
                value={statusInput}
                onChange={(e) => setStatusInput(e.target.value as StatusMeja)}
                className="sketch-input min-h-11 w-full px-3.5 py-2 text-sm"
              >
                <option value="kosong">Kosong</option>
                <option value="terisi">Terisi</option>
                <option value="reservasi">Reservasi</option>
              </select>
            </div>
          )}
          {formError && (
            <p className="rounded-md border border-[#B91C1C] bg-[#FEE2E2] px-3 py-2 text-xs font-semibold text-[#B91C1C]">
              {formError}
            </p>
          )}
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
              Simpan Meja
            </button>
          </div>
        </form>
      </SketchModal>
    </div>
  );
};
