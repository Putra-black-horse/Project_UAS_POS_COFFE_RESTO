import React, { useState } from 'react';
import { IconEdit, IconKey, IconPlus, IconShieldLock, IconTrash, IconUserCheck } from '@tabler/icons-react';
import { usePos } from '../context/PosContext';
import { Kasir, PeranKasir } from '../types/pos';
import { StatusBadge } from '../components/ui/StatusBadge';
import { SketchModal } from '../components/ui/SketchModal';
import { formatTanggalJam } from '../utils/format';

export const KasirKeamananPage: React.FC = () => {
  const {
    db,
    currentUser,
    addKasir,
    updateKasir,
    toggleKasirStatus,
    updateKasirPassword,
    deleteKasir,
  } = usePos();

  const [addOpen, setAddOpen] = useState(false);
  const [editingKasir, setEditingKasir] = useState<Kasir | null>(null);
  const [nama, setNama] = useState('');
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [peran, setPeran] = useState<PeranKasir>('kasir');
  const [formError, setFormError] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);

  const [pwdTargetId, setPwdTargetId] = useState<number | null>(null);
  const [newPwd, setNewPwd] = useState('');
  const isAdmin = currentUser?.peran === 'admin';

  const openCreate = () => {
    setEditingKasir(null);
    setNama('');
    setUsername('');
    setPassword('');
    setPeran('kasir');
    setFormError(null);
    setAddOpen(true);
  };

  const openEdit = (k: Kasir) => {
    setEditingKasir(k);
    setNama(k.nama);
    setUsername(k.username);
    setPassword('');
    setPeran(k.peran);
    setFormError(null);
    setAddOpen(true);
  };

  const handleSaveKasir = async (e: React.FormEvent) => {
    e.preventDefault();
    if (editingKasir) {
      if (!nama.trim()) {
        setFormError('Nama petugas wajib diisi.');
        return;
      }
      const res = await updateKasir(editingKasir.id_kasir, { nama: nama.trim(), peran });
      if (!res.ok) {
        setFormError(res.error ?? 'Gagal memperbarui akun.');
        return;
      }
      setAddOpen(false);
      return;
    }

    if (!nama.trim() || !username.trim() || password.length < 4) {
      setFormError('Nama, username, dan kata sandi (min. 4 karakter) wajib diisi.');
      return;
    }
    const res = await addKasir({ nama, username, password, peran });
    if (!res.ok) {
      setFormError(res.error ?? 'Gagal menambah akun.');
      return;
    }
    setNama('');
    setUsername('');
    setPassword('');
    setFormError(null);
    setAddOpen(false);
  };

  const handleSavePassword = async (e: React.FormEvent) => {
    e.preventDefault();
    if (pwdTargetId === null || newPwd.length < 4) return;
    setActionError(null);
    const res = await updateKasirPassword(pwdTargetId, newPwd);
    if (!res.ok) {
      setActionError(res.error ?? 'Gagal mengubah kata sandi.');
      return;
    }
    setPwdTargetId(null);
    setNewPwd('');
  };

  const handleDeleteKasir = async (k: Kasir) => {
    setActionError(null);
    const res = await deleteKasir(k.id_kasir);
    if (!res.ok) {
      setActionError(res.error ?? 'Gagal menghapus akun kasir.');
    }
  };

  return (
    <div className="space-y-5">
      <div className="sketch-card flex flex-col gap-4 p-5 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-3xl leading-none text-[#292524]">
            {isAdmin ? 'Akun Kasir & Audit Keamanan' : 'Akun Saya & Keamanan'}
          </h1>
          <p className="mt-1 text-sm text-[#57534E]">
            {isAdmin
              ? 'Kelola akun petugas dan pantau log keamanan login.'
              : 'Anda hanya dapat mengubah kata sandi akun sendiri.'}
          </p>
        </div>
        {isAdmin && (
          <button
            type="button"
            onClick={openCreate}
            className="sketch-btn inline-flex min-h-11 items-center gap-1.5 bg-[#C2410C] px-4 py-2 text-xs font-bold text-white"
          >
            <IconPlus size={16} stroke={2} />
            <span>Tambah Akun Kasir</span>
          </button>
        )}
      </div>

      {actionError && (
        <div
          role="alert"
          className="sketch-card-flat border-[#B91C1C] bg-[#FEE2E2] px-4 py-3 text-xs font-semibold text-[#B91C1C]"
        >
          {actionError}
        </div>
      )}

      {isAdmin ? (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          {db.kasir.map((k) => {
            const isSelf = currentUser?.id_kasir === k.id_kasir;
            const handledOrders = db.pesanan.filter((p) => p.id_kasir === k.id_kasir).length;

            return (
              <article key={k.id_kasir} className="sketch-card p-4 flex flex-col justify-between">
                <div>
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex items-center gap-2.5">
                      <IconUserCheck size={22} stroke={1.85} className="text-[#C2410C]" />
                      <div>
                        <h2 className="text-2xl leading-none text-[#292524]">
                          {k.nama}{' '}
                          {isSelf && <span className="text-sm text-[#C2410C]">(Anda)</span>}
                        </h2>
                        <p className="mt-1 text-xs text-[#57534E]">
                          @{k.username} | Peran: <strong className="uppercase">{k.peran}</strong>
                        </p>
                      </div>
                    </div>
                    <StatusBadge status={k.status} />
                  </div>

                  <p className="mt-3 text-xs text-[#57534E]">
                    Total transaksi ditangani:{' '}
                    <strong className="tabular-nums">{handledOrders}</strong>
                  </p>
                </div>

                <div className="mt-4 flex flex-wrap gap-2 border-t border-dashed border-[#292524] pt-3">
                  <button
                    type="button"
                    onClick={() => openEdit(k)}
                    aria-label={`Ubah akun ${k.nama}`}
                    className="sketch-btn inline-flex min-h-11 items-center gap-1.5 bg-white px-3 py-1.5 text-xs font-bold text-[#292524]"
                  >
                    <IconEdit size={15} stroke={1.85} />
                    <span>Ubah</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setPwdTargetId(k.id_kasir);
                      setNewPwd('');
                    }}
                    className="sketch-btn inline-flex min-h-11 items-center gap-1.5 bg-white px-3 py-1.5 text-xs font-bold text-[#292524]"
                  >
                    <IconKey size={15} stroke={1.85} />
                    <span>Kata Sandi</span>
                  </button>
                  <button
                    type="button"
                    disabled={isSelf}
                    onClick={() => void toggleKasirStatus(k.id_kasir)}
                    className={`sketch-btn min-h-11 px-3 py-1.5 text-xs font-bold ${
                      k.status === 'aktif'
                        ? 'bg-[#FEE2E2] text-[#B91C1C]'
                        : 'bg-[#DCFCE7] text-[#15803D]'
                    }`}
                  >
                    {k.status === 'aktif' ? 'Nonaktifkan' : 'Aktifkan'}
                  </button>
                  <button
                    type="button"
                    disabled={isSelf}
                    onClick={() => void handleDeleteKasir(k)}
                    aria-label={`Hapus akun ${k.nama}`}
                    className="sketch-btn flex h-11 w-11 items-center justify-center bg-[#FEE2E2] text-[#B91C1C]"
                  >
                    <IconTrash size={15} stroke={1.85} />
                  </button>
                </div>
              </article>
            );
          })}
        </div>
      ) : (
        <section className="sketch-card flex flex-col gap-4 p-5 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-start gap-3">
            <IconKey size={22} stroke={1.85} className="mt-0.5 shrink-0 text-[#C2410C]" />
            <div>
              <h2 className="text-2xl leading-none text-[#292524]">Kata Sandi Akun</h2>
              <p className="mt-1 text-sm text-[#57534E]">
                Masuk sebagai {currentUser?.nama} (@{currentUser?.username}).
              </p>
            </div>
          </div>
          <button
            type="button"
            disabled={!currentUser}
            onClick={() => {
              if (currentUser) {
                setPwdTargetId(currentUser.id_kasir);
                setNewPwd('');
              }
            }}
            className="sketch-btn inline-flex min-h-11 items-center justify-center gap-1.5 bg-[#C2410C] px-4 py-2 text-xs font-bold text-white disabled:opacity-50"
          >
            <IconKey size={16} stroke={2} />
            <span>Ubah Kata Sandi</span>
          </button>
        </section>
      )}

      {/* Security Audit Log Table */}
      {isAdmin && (
        <section className="sketch-card p-5">
        <div className="mb-3 flex items-center gap-2">
          <IconShieldLock size={22} stroke={1.85} className="text-[#C2410C]" />
          <div>
            <h2 className="text-2xl leading-none text-[#292524]">Log Audit Keamanan Login</h2>
            <p className="text-xs text-[#57534E]">
              Mencatat setiap upaya autentikasi, tantangan CAPTCHA, dan blokir rate-limit (HTTP 429).
            </p>
          </div>
        </div>

        {/* Mobile & Tablet Card View */}
        <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2 lg:hidden">
          {db.audit_logs.slice(0, 15).map((log) => (
            <div
              key={log.id}
              className="rounded-[10px_4px_10px_4px] border-2 border-[#292524] bg-[#FAF7F2] p-3 text-xs space-y-1.5"
            >
              <div className="flex items-start justify-between gap-2">
                <span className="font-bold text-[#292524]">@{log.username}</span>
                <StatusBadge status={log.status} />
              </div>
              <p className="text-[#292524]">{log.catatan}</p>
              <p className="tabular-nums text-[11px] text-[#57534E]">
                {formatTanggalJam(log.timestamp)} | {log.ip_address}
              </p>
            </div>
          ))}
        </div>

        {/* Desktop Table View */}
        <div className="hidden lg:block overflow-x-auto">
          <table className="w-full border-collapse text-left text-xs">
            <thead>
              <tr className="border-b-2 border-[#292524] bg-[#F3EDE2] uppercase text-[#292524]">
                <th className="px-3 py-2.5 font-bold">Waktu</th>
                <th className="px-3 py-2.5 font-bold">Username</th>
                <th className="px-3 py-2.5 font-bold">IP / Klien</th>
                <th className="px-3 py-2.5 font-bold">Status</th>
                <th className="px-3 py-2.5 font-bold">Keterangan</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#292524]/25">
              {db.audit_logs.slice(0, 15).map((log) => (
                <tr key={log.id} className="hover:bg-[#FAF7F2]">
                  <td className="whitespace-nowrap px-3 py-2.5 tabular-nums text-[#57534E]">
                    {formatTanggalJam(log.timestamp)}
                  </td>
                  <td className="px-3 py-2.5 font-bold text-[#292524]">{log.username}</td>
                  <td className="px-3 py-2.5 text-[#57534E]">{log.ip_address}</td>
                  <td className="px-3 py-2.5">
                    <StatusBadge status={log.status} />
                  </td>
                  <td className="px-3 py-2.5 text-[#292524]">{log.catatan}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        </section>
      )}

      {/* Add/Edit Kasir Modal */}
      {isAdmin && (
        <SketchModal
          open={addOpen}
          onClose={() => setAddOpen(false)}
          title={editingKasir ? `Ubah Akun: ${editingKasir.nama}` : 'Tambah Akun Petugas'}
          maxWidthClass="max-w-md"
        >
        <form onSubmit={(e) => void handleSaveKasir(e)} className="space-y-3.5">
          <div>
            <label htmlFor="kasir-nama" className="mb-1 block text-sm font-semibold">
              Nama Lengkap
            </label>
            <input
              id="kasir-nama"
              type="text"
              required
              value={nama}
              onChange={(e) => setNama(e.target.value)}
              placeholder="Nama petugas"
              className="sketch-input min-h-11 w-full px-3.5 py-2 text-sm"
            />
          </div>
          {!editingKasir && (
            <>
              <div>
                <label htmlFor="kasir-user" className="mb-1 block text-sm font-semibold">
                  Username
                </label>
                <input
                  id="kasir-user"
                  type="text"
                  required
                  value={username}
                  onChange={(e) => setUsername(e.target.value)}
                  placeholder="Contoh: kasir2"
                  className="sketch-input min-h-11 w-full px-3.5 py-2 text-sm"
                />
              </div>
              <div>
                <label htmlFor="kasir-pass" className="mb-1 block text-sm font-semibold">
                  Kata Sandi Awal
                </label>
                <input
                  id="kasir-pass"
                  type="password"
                  required
                  minLength={4}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Minimal 4 karakter"
                  className="sketch-input min-h-11 w-full px-3.5 py-2 text-sm"
                />
              </div>
            </>
          )}
          <div>
            <label htmlFor="kasir-peran" className="mb-1 block text-sm font-semibold">
              Peran
            </label>
            <select
              id="kasir-peran"
              value={peran}
              onChange={(e) => setPeran(e.target.value as PeranKasir)}
              className="sketch-input min-h-11 w-full px-3.5 py-2 text-sm"
            >
              <option value="kasir">Kasir (Front-of-House)</option>
              <option value="admin">Admin / Pemilik Kafe</option>
            </select>
          </div>
          {formError && (
            <p className="rounded-md border border-[#B91C1C] bg-[#FEE2E2] px-3 py-2 text-xs font-semibold text-[#B91C1C]">
              {formError}
            </p>
          )}
          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setAddOpen(false)}
              className="sketch-btn min-h-11 bg-white px-4 py-2 text-sm font-semibold"
            >
              Batal
            </button>
            <button
              type="submit"
              className="sketch-btn min-h-11 bg-[#C2410C] px-4 py-2 text-sm font-bold text-white"
            >
              {editingKasir ? 'Simpan Perubahan' : 'Buat Akun'}
            </button>
          </div>
        </form>
        </SketchModal>
      )}

      {/* Change Password Modal */}
      <SketchModal
        open={pwdTargetId !== null}
        onClose={() => setPwdTargetId(null)}
        title={isAdmin ? 'Ubah Kata Sandi Kasir' : 'Ubah Kata Sandi Akun'}
        maxWidthClass="max-w-sm"
      >
        <form onSubmit={(e) => void handleSavePassword(e)} className="space-y-4">
          <div>
            <label htmlFor="new-pwd" className="mb-1 block text-sm font-semibold">
              Kata Sandi Baru (min. 4 karakter)
            </label>
            <input
              id="new-pwd"
              type="password"
              required
              minLength={4}
              value={newPwd}
              onChange={(e) => setNewPwd(e.target.value)}
              className="sketch-input min-h-11 w-full px-3.5 py-2 text-sm"
            />
          </div>
          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setPwdTargetId(null)}
              className="sketch-btn min-h-11 bg-white px-4 py-2 text-sm font-semibold"
            >
              Batal
            </button>
            <button
              type="submit"
              className="sketch-btn min-h-11 bg-[#C2410C] px-4 py-2 text-sm font-bold text-white"
            >
              Simpan Sandi
            </button>
          </div>
        </form>
      </SketchModal>
    </div>
  );
};
