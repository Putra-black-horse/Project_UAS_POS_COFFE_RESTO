import React from 'react';
import {
  IconAlertTriangle,
  IconCheck,
  IconClock,
  IconX,
} from '@tabler/icons-react';

type Tone = 'matcha' | 'honey' | 'berry' | 'neutral';

const STATUS_CONFIG: Record<string, { label: string; tone: Tone; icon: 'check' | 'warn' | 'clock' | 'x' }> = {
  tersedia: { label: 'Tersedia', tone: 'matcha', icon: 'check' },
  kosong: { label: 'Kosong', tone: 'matcha', icon: 'check' },
  lunas: { label: 'Lunas', tone: 'matcha', icon: 'check' },
  selesai: { label: 'Selesai', tone: 'matcha', icon: 'check' },
  aktif: { label: 'Aktif', tone: 'matcha', icon: 'check' },
  berhasil: { label: 'Berhasil', tone: 'matcha', icon: 'check' },

  proses: { label: 'Diproses', tone: 'honey', icon: 'clock' },
  reservasi: { label: 'Reservasi', tone: 'honey', icon: 'clock' },
  pending: { label: 'Menunggu', tone: 'honey', icon: 'clock' },
  draft: { label: 'Draft', tone: 'honey', icon: 'clock' },
  stok_menipis: { label: 'Stok Menipis', tone: 'honey', icon: 'warn' },
  captcha_gagal: { label: 'CAPTCHA Gagal', tone: 'honey', icon: 'warn' },

  habis: { label: 'Habis', tone: 'berry', icon: 'x' },
  terisi: { label: 'Terisi', tone: 'berry', icon: 'warn' },
  batal: { label: 'Batal', tone: 'berry', icon: 'x' },
  gagal: { label: 'Gagal', tone: 'berry', icon: 'x' },
  nonaktif: { label: 'Nonaktif', tone: 'berry', icon: 'x' },
  gagal_kredensial: { label: 'Kredensial Salah', tone: 'berry', icon: 'x' },
  diblokir_429: { label: 'Diblokir 429', tone: 'berry', icon: 'x' },
  akun_nonaktif: { label: 'Akun Nonaktif', tone: 'berry', icon: 'x' },
};

const TONE_CLASSES: Record<Tone, string> = {
  matcha: 'bg-[#DCFCE7] text-[#15803D] border-[#15803D]',
  honey: 'bg-[#FEF3C7] text-[#B45309] border-[#B45309]',
  berry: 'bg-[#FEE2E2] text-[#B91C1C] border-[#B91C1C]',
  neutral: 'bg-[#F3EDE2] text-[#292524] border-[#292524]',
};

export const StatusBadge: React.FC<{ status: string; customLabel?: string }> = ({
  status,
  customLabel,
}) => {
  const cfg = STATUS_CONFIG[status] ?? {
    label: status,
    tone: 'neutral' as Tone,
    icon: 'clock' as const,
  };

  const IconComp =
    cfg.icon === 'check'
      ? IconCheck
      : cfg.icon === 'warn'
        ? IconAlertTriangle
        : cfg.icon === 'x'
          ? IconX
          : IconClock;

  return (
    <span
      className={`inline-flex items-center gap-1 rounded-[8px_3px_9px_3px] border px-2 py-0.5 text-xs font-semibold ${TONE_CLASSES[cfg.tone]}`}
    >
      <IconComp size={13} stroke={2} aria-hidden="true" />
      <span>{customLabel ?? cfg.label}</span>
    </span>
  );
};
