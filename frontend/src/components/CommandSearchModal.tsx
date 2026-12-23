import React, { useEffect, useMemo, useRef, useState } from 'react';
import { IconPlus, IconSearch, IconUser, IconX } from '@tabler/icons-react';
import { MenuItem, Pelanggan } from '../types/pos';
import { usePos } from '../context/PosContext';
import { formatRupiah } from '../utils/format';
import { StatusBadge } from './ui/StatusBadge';

interface CommandSearchModalProps {
  open: boolean;
  onClose: () => void;
  onSelectMenu: (menu: MenuItem) => void;
  onSelectCustomer: (customer: Pelanggan) => void;
}

export const CommandSearchModal: React.FC<CommandSearchModalProps> = ({
  open,
  onClose,
  onSelectMenu,
  onSelectCustomer,
}) => {
  const { db } = usePos();
  const [query, setQuery] = useState('');
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (!open) return;
    setQuery('');
    const focusTimer = window.setTimeout(() => inputRef.current?.focus(), 30);
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => {
      window.clearTimeout(focusTimer);
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [open, onClose]);

  const normalized = query.trim().toLowerCase();

  const matchedMenus = useMemo(() => {
    return db.menu
      .filter(
        (m) =>
          !normalized ||
          m.nama_menu.toLowerCase().includes(normalized) ||
          (m.deskripsi ?? '').toLowerCase().includes(normalized)
      )
      .slice(0, 6);
  }, [db.menu, normalized]);

  const matchedCustomers = useMemo(() => {
    return db.pelanggan
      .filter(
        (c) =>
          !normalized ||
          c.nama.toLowerCase().includes(normalized) ||
          (c.no_telepon ?? '').toLowerCase().includes(normalized)
      )
      .slice(0, 4);
  }, [db.pelanggan, normalized]);

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-start justify-center bg-[#292524]/50 p-4 pt-16 sm:pt-24 no-print"
      role="dialog"
      aria-modal="true"
      aria-label="Pencarian cepat menu dan pelanggan"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="sketch-card w-full max-w-xl overflow-hidden bg-[#FAF7F2]">
        <div className="flex items-center gap-2 border-b-2 border-[#292524] bg-white px-4 py-3">
          <IconSearch size={20} stroke={1.85} className="text-[#57534E] shrink-0" />
          <input
            ref={inputRef}
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Cari nama menu atau pelanggan terdaftar..."
            className="w-full rounded bg-transparent px-1.5 py-1 text-sm text-[#292524]"
          />
          <button
            type="button"
            onClick={onClose}
            aria-label="Tutup pencarian cepat"
            className="flex h-11 w-11 shrink-0 items-center justify-center rounded-md border border-[#292524] bg-[#F3EDE2] text-[#292524]"
          >
            <IconX size={16} stroke={1.85} />
          </button>
        </div>

        <div className="max-h-[60dvh] overflow-y-auto p-4 space-y-4">
          <div>
            <p className="mb-2 text-xs font-bold uppercase tracking-wide text-[#57534E]">
              Item Menu ({matchedMenus.length})
            </p>
            {matchedMenus.length === 0 ? (
              <p className="text-xs text-[#57534E]">Tidak ada menu yang cocok.</p>
            ) : (
              <div className="space-y-1.5">
                {matchedMenus.map((m) => (
                  <button
                    key={m.id_menu}
                    type="button"
                    disabled={m.status === 'habis'}
                    onClick={() => {
                      onSelectMenu(m);
                      onClose();
                    }}
                    className="flex min-h-11 w-full items-center justify-between gap-3 rounded-[10px_4px_10px_4px] border-2 border-[#292524] bg-white px-3 py-2 text-left transition-colors hover:bg-[#F3EDE2] disabled:opacity-55 disabled:cursor-not-allowed"
                  >
                    <div className="min-w-0">
                      <p className="truncate text-sm font-bold text-[#292524]">{m.nama_menu}</p>
                      <p className="text-xs tabular-nums text-[#57534E]">
                        {formatRupiah(m.harga)}
                      </p>
                    </div>
                    <div className="flex items-center gap-2 shrink-0">
                      <StatusBadge status={m.status} />
                      {m.status === 'tersedia' && (
                        <IconPlus size={16} stroke={2} className="text-[#C2410C]" />
                      )}
                    </div>
                  </button>
                ))}
              </div>
            )}
          </div>

          <div>
            <p className="mb-2 text-xs font-bold uppercase tracking-wide text-[#57534E]">
              Pelanggan Terdaftar ({matchedCustomers.length})
            </p>
            {matchedCustomers.length === 0 ? (
              <p className="text-xs text-[#57534E]">Tidak ada pelanggan yang cocok.</p>
            ) : (
              <div className="space-y-1.5">
                {matchedCustomers.map((c) => (
                  <button
                    key={c.id_pelanggan}
                    type="button"
                    onClick={() => {
                      onSelectCustomer(c);
                      onClose();
                    }}
                    className="flex min-h-11 w-full items-center justify-between gap-3 rounded-[10px_4px_10px_4px] border-2 border-[#292524] bg-white px-3 py-2 text-left transition-colors hover:bg-[#F3EDE2]"
                  >
                    <div className="flex items-center gap-2.5 min-w-0">
                      <IconUser size={18} stroke={1.85} className="text-[#57534E] shrink-0" />
                      <div className="min-w-0">
                        <p className="truncate text-sm font-bold text-[#292524]">{c.nama}</p>
                        <p className="truncate text-xs text-[#57534E]">
                          {c.no_telepon ?? 'Tanpa nomor telepon'}
                        </p>
                      </div>
                    </div>
                    <span className="text-xs font-semibold text-[#C2410C]">Pilih</span>
                  </button>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
