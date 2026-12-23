import React, { useEffect, useState } from 'react';
import {
  IconArmchair,
  IconBook,
  IconChartBar,
  IconCoffee,
  IconLayoutSidebarLeftCollapse,
  IconLayoutSidebarLeftExpand,
  IconLogout,
  IconMenu2,
  IconPackages,
  IconReceipt,
  IconShieldLock,
  IconToolsKitchen2,
  IconUsers,
  IconX,
} from '@tabler/icons-react';
import { AppPage } from '../types/pos';
import { usePos } from '../context/PosContext';
import restoLogo from '../assets/Resto_Logo.png';

interface AppShellProps {
  currentPage: AppPage;
  onNavigate: (page: AppPage) => void;
  onOpenWalkthrough: () => void;
  children: React.ReactNode;
}

export const AppShell: React.FC<AppShellProps> = ({
  currentPage,
  onNavigate,
  onOpenWalkthrough,
  children,
}) => {
  const { db, currentUser, logout } = usePos();
  const [sidebarOpen, setSidebarOpen] = useState(() =>
    typeof window !== 'undefined' ? window.innerWidth >= 1280 : true
  );
  const [mobileDrawerOpen, setMobileDrawerOpen] = useState(false);

  useEffect(() => {
    if (!mobileDrawerOpen) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setMobileDrawerOpen(false);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [mobileDrawerOpen]);

  const activeOrderCount = db.pesanan.filter(
    (p) => p.status === 'proses' || p.status === 'draft'
  ).length;
  const lowStockCount = db.stok_bahan.filter((b) => b.jumlah_stok <= b.stok_minimum).length;

  const navItems: Array<{
    id: AppPage;
    label: string;
    Icon: React.ComponentType<{ size?: number | string; stroke?: number | string }>;
    badge?: number;
    badgeTone?: 'honey' | 'berry';
  }> = [
    { id: 'pos', label: 'Kasir POS', Icon: IconCoffee },
    { id: 'meja', label: 'Meja', Icon: IconArmchair },
    {
      id: 'pesanan',
      label: 'Pesanan',
      Icon: IconReceipt,
      badge: activeOrderCount > 0 ? activeOrderCount : undefined,
      badgeTone: 'honey',
    },
    { id: 'menu', label: 'Menu & Resep', Icon: IconToolsKitchen2 },
    {
      id: 'stok',
      label: 'Stok Bahan',
      Icon: IconPackages,
      badge: lowStockCount > 0 ? lowStockCount : undefined,
      badgeTone: 'berry',
    },
    { id: 'pelanggan', label: 'Pelanggan', Icon: IconUsers },
    { id: 'laporan', label: 'Laporan', Icon: IconChartBar },
    { id: 'kasir', label: 'Akun & Keamanan', Icon: IconShieldLock },
  ];

  const handleNavClick = (page: AppPage) => {
    onNavigate(page);
    setMobileDrawerOpen(false);
  };

  const renderNavButton = (
    item: (typeof navItems)[number],
    collapsed: boolean
  ) => {
    const { id, label, Icon, badge, badgeTone } = item;
    const active = currentPage === id;

    return (
      <button
        key={id}
        type="button"
        onClick={() => handleNavClick(id)}
        aria-current={active ? 'page' : undefined}
        aria-label={collapsed ? label : undefined}
        title={collapsed ? label : undefined}
        className={`relative flex min-h-11 w-full items-center ${
          collapsed ? 'justify-center px-2' : 'justify-between px-3'
        } gap-2.5 rounded-[12px_4px_12px_4px] border-2 py-2 text-xs font-bold transition-colors ${
          active
            ? 'border-[#292524] bg-[#C2410C] text-white'
            : 'border-transparent bg-transparent text-[#292524] hover:border-[#292524] hover:bg-white'
        }`}
      >
        <span className={`flex items-center ${collapsed ? 'justify-center' : 'gap-2.5 min-w-0'}`}>
          <Icon size={20} stroke={1.85} />
          {!collapsed && <span className="truncate">{label}</span>}
        </span>

        {badge !== undefined && !collapsed && (
          <span
            className={`shrink-0 rounded px-1.5 py-0.5 text-[10px] font-extrabold tabular-nums ${
              active
                ? 'bg-white text-[#C2410C]'
                : badgeTone === 'berry'
                  ? 'bg-[#FEE2E2] text-[#B91C1C]'
                  : 'bg-[#FEF3C7] text-[#B45309]'
            }`}
          >
            {badge}
          </span>
        )}

        {badge !== undefined && collapsed && (
          <span
            className={`absolute right-1 top-1 min-w-4 rounded-full border border-[#292524] px-1 text-center text-[10px] font-extrabold leading-tight tabular-nums ${
              badgeTone === 'berry'
                ? 'bg-[#FEE2E2] text-[#B91C1C]'
                : 'bg-[#FEF3C7] text-[#B45309]'
            }`}
          >
            {badge}
          </span>
        )}
      </button>
    );
  };

  return (
    <div className="min-h-dvh bg-[#FAF7F2] text-[#292524] flex flex-col lg:flex-row">
      {/* Mobile & Small Tablet Top Header */}
      <header className="sticky top-0 z-30 flex items-center justify-between gap-2 border-b-2 border-[#292524] bg-[#F3EDE2] px-3 py-2.5 lg:hidden no-print">
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setMobileDrawerOpen(true)}
            aria-expanded={mobileDrawerOpen}
            aria-label="Buka sidebar navigasi"
            className="sketch-btn inline-flex min-h-11 items-center gap-1.5 bg-white px-3 py-1.5 text-xs font-bold text-[#292524]"
          >
            <IconMenu2 size={18} stroke={1.85} />
            <span>Menu</span>
          </button>

          <button
            type="button"
            onClick={() => handleNavClick('pos')}
            className="flex items-center gap-2 rounded-md text-left"
          >
            <img
              src={restoLogo}
              alt="Logo Kopi Sketsa"
              className="h-9 w-9 shrink-0 object-contain"
            />
            <div>
              <span className="block font-sketch text-xl leading-none text-[#292524]">
                Kopi Sketsa
              </span>
              <span className="block text-[11px] font-semibold text-[#57534E]">
                {currentUser?.nama ?? 'Kasir'}
              </span>
            </div>
          </button>
        </div>

        <button
          type="button"
          onClick={onOpenWalkthrough}
          className="sketch-btn inline-flex min-h-11 items-center gap-1.5 bg-white px-3 py-1.5 text-xs font-bold text-[#292524]"
        >
          <IconBook size={16} stroke={1.85} />
          <span className="hidden sm:inline">Panduan Demo</span>
        </button>
      </header>

      {/* Desktop Collapsible Left Sidebar */}
      <aside
        aria-label="Sidebar navigasi utama"
        className={`hidden lg:flex lg:sticky lg:top-0 lg:h-dvh lg:shrink-0 flex-col border-r-2 border-[#292524] bg-[#F3EDE2] transition-[width] duration-150 no-print ${
          sidebarOpen ? 'w-64' : 'w-20'
        }`}
      >
        {/* Sidebar Header: Brand + Collapse/Expand Toggle */}
        <div
          className={`flex items-center border-b-2 border-[#292524] p-3 ${
            sidebarOpen ? 'justify-between gap-2' : 'flex-col gap-2'
          }`}
        >
          <button
            type="button"
            onClick={() => handleNavClick('pos')}
            title="Kembali ke Layar Kasir POS"
            className="flex items-center gap-2.5 rounded-md text-left min-w-0"
          >
            <img
              src={restoLogo}
              alt="Logo Kopi Sketsa"
              className="h-10 w-10 shrink-0 object-contain"
            />
            {sidebarOpen && (
              <div className="min-w-0">
                <span className="block truncate font-sketch text-2xl leading-none text-[#292524]">
                  Kopi Sketsa
                </span>
                <span className="mt-0.5 block truncate text-[11px] font-semibold text-[#57534E]">
                  {currentUser?.nama ?? 'Kasir'} ({currentUser?.peran ?? 'kasir'})
                </span>
              </div>
            )}
          </button>

          <button
            type="button"
            onClick={() => setSidebarOpen((prev) => !prev)}
            aria-expanded={sidebarOpen}
            aria-label={sidebarOpen ? 'Tutup sidebar kiri' : 'Buka sidebar kiri'}
            title={sidebarOpen ? 'Tutup Sidebar' : 'Buka Sidebar'}
            className="sketch-btn flex h-11 w-11 shrink-0 items-center justify-center bg-white text-[#292524]"
          >
            {sidebarOpen ? (
              <IconLayoutSidebarLeftCollapse size={18} stroke={1.85} />
            ) : (
              <IconLayoutSidebarLeftExpand size={18} stroke={1.85} />
            )}
          </button>
        </div>

        {/* Sidebar Navigation Links */}
        <nav className="flex-1 space-y-1.5 overflow-y-auto p-2.5">
          {navItems.map((item) => renderNavButton(item, !sidebarOpen))}
        </nav>

        {/* Sidebar Footer Actions */}
        <div className="space-y-2 border-t-2 border-[#292524] p-2.5">
          <button
            type="button"
            onClick={onOpenWalkthrough}
            aria-label={!sidebarOpen ? 'Panduan Demo' : undefined}
            title={!sidebarOpen ? 'Panduan Demo' : undefined}
            className={`sketch-btn flex min-h-11 w-full items-center ${
              sidebarOpen ? 'justify-start px-3' : 'justify-center px-2'
            } gap-2 bg-[#FAF7F2] py-2 text-xs font-bold text-[#292524]`}
          >
            <IconBook size={18} stroke={1.85} />
            {sidebarOpen && <span>Panduan Demo</span>}
          </button>

          <button
            type="button"
            onClick={logout}
            aria-label={!sidebarOpen ? 'Keluar dari sesi kasir' : undefined}
            title={!sidebarOpen ? 'Keluar' : undefined}
            className={`sketch-btn flex min-h-11 w-full items-center ${
              sidebarOpen ? 'justify-start px-3' : 'justify-center px-2'
            } gap-2 bg-white py-2 text-xs font-bold text-[#B91C1C]`}
          >
            <IconLogout size={18} stroke={1.85} />
            {sidebarOpen && <span>Keluar</span>}
          </button>
        </div>
      </aside>

      {/* Mobile Left Slide-Over Sidebar Drawer */}
      {mobileDrawerOpen && (
        <div
          className="fixed inset-0 z-50 flex lg:hidden no-print"
          role="dialog"
          aria-modal="true"
          aria-label="Sidebar navigasi seluler"
          onClick={(e) => {
            if (e.target === e.currentTarget) setMobileDrawerOpen(false);
          }}
        >
          <div
            className="fixed inset-0 bg-[#292524]/45"
            aria-hidden="true"
            onClick={() => setMobileDrawerOpen(false)}
          />

          <aside className="relative z-10 flex h-full w-72 max-w-[85vw] flex-col border-r-2 border-[#292524] bg-[#F3EDE2]">
            <div className="flex items-center justify-between gap-2 border-b-2 border-[#292524] p-3.5">
              <div className="flex items-center gap-2.5 min-w-0">
                <img
                  src={restoLogo}
                  alt="Logo Kopi Sketsa"
                  className="h-10 w-10 shrink-0 object-contain"
                />
                <div className="min-w-0">
                  <span className="block truncate font-sketch text-2xl leading-none text-[#292524]">
                    Kopi Sketsa
                  </span>
                  <span className="mt-0.5 block truncate text-[11px] font-semibold text-[#57534E]">
                    {currentUser?.nama ?? 'Kasir'} ({currentUser?.peran ?? 'kasir'})
                  </span>
                </div>
              </div>

              <button
                type="button"
                onClick={() => setMobileDrawerOpen(false)}
                aria-label="Tutup sidebar navigasi"
                className="sketch-btn flex h-11 w-11 shrink-0 items-center justify-center bg-white text-[#292524]"
              >
                <IconX size={18} stroke={1.85} />
              </button>
            </div>

            <nav aria-label="Navigasi seluler" className="flex-1 space-y-1.5 overflow-y-auto p-3">
              {navItems.map((item) => renderNavButton(item, false))}
            </nav>

            <div className="space-y-2 border-t-2 border-[#292524] p-3">
              <button
                type="button"
                onClick={() => {
                  setMobileDrawerOpen(false);
                  onOpenWalkthrough();
                }}
                className="sketch-btn flex min-h-11 w-full items-center justify-start gap-2 bg-[#FAF7F2] px-3 py-2 text-xs font-bold text-[#292524]"
              >
                <IconBook size={18} stroke={1.85} />
                <span>Panduan Demo</span>
              </button>

              <button
                type="button"
                onClick={() => {
                  setMobileDrawerOpen(false);
                  logout();
                }}
                className="sketch-btn flex min-h-11 w-full items-center justify-start gap-2 bg-white px-3 py-2 text-xs font-bold text-[#B91C1C]"
              >
                <IconLogout size={18} stroke={1.85} />
                <span>Keluar dari Sesi Kasir</span>
              </button>
            </div>
          </aside>
        </div>
      )}

      {/* Main Content Area */}
      <main className="min-w-0 flex-1 p-3 sm:p-5">
        <div className="mx-auto w-full max-w-[1360px]">{children}</div>
      </main>
    </div>
  );
};
