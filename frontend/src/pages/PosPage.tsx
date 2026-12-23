import React, { useEffect, useMemo, useState } from 'react';
import {
  IconArmchair,
  IconCash,
  IconCheck,
  IconCoffee,
  IconCreditCard,
  IconDeviceMobile,
  IconMinus,
  IconNote,
  IconPlus,
  IconQrcode,
  IconSearch,
  IconShoppingBag,
  IconTrash,
  IconToolsKitchen2,
  IconX,
} from '@tabler/icons-react';
import {
  CartItem,
  MenuItem,
  MetodePembayaran,
  Pelanggan,
  TipePesanan,
} from '../types/pos';
import { usePos } from '../context/PosContext';
import { formatRupiah } from '../utils/format';
import { SketchModal } from '../components/ui/SketchModal';
import { ViewState } from '../components/ui/ViewState';
import { CommandSearchModal } from '../components/CommandSearchModal';
import { MidtransSnapModal } from '../components/MidtransSnapModal';
import { ReceiptModal } from '../components/ReceiptModal';

import coffeeArt from '../assets/Coffe.png';
import teaArt from '../assets/Tea.png';
import restoArt from '../assets/Resto_Logo.png';

function getCategoryIllustration(categoryName: string): string | null {
  const lower = categoryName.toLowerCase();
  if (lower.includes('espresso') || lower.includes('kopi')) return coffeeArt;
  if (lower.includes('non-coffee') || lower.includes('tea') || lower.includes('teh')) return teaArt;
  if (lower.includes('main') || lower.includes('pastry')) return restoArt;
  return null;
}

export const PosPage: React.FC = () => {
  const { db, createOrderAndPayCash, createOrderWithMidtrans } = usePos();

  const [selectedCategoryId, setSelectedCategoryId] = useState<number | 'all'>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [commandOpen, setCommandOpen] = useState(false);

  // Cart & order context state
  const [tipe, setTipe] = useState<TipePesanan>('dine_in');
  const [selectedMejaId, setSelectedMejaId] = useState<number | null>(() => {
    const firstAvail = db.meja.find((m) => m.status === 'kosong' || m.status === 'reservasi');
    return firstAvail ? firstAvail.id_meja : null;
  });
  const [selectedPelangganId, setSelectedPelangganId] = useState<number | null>(null);
  const [orderCatatan, setOrderCatatan] = useState('');
  const [cart, setCart] = useState<CartItem[]>([]);
  const [mobileCartOpen, setMobileCartOpen] = useState(false);

  // Checkout & Modals
  const [checkoutOpen, setCheckoutOpen] = useState(false);
  const [paymentMethod, setPaymentMethod] = useState<MetodePembayaran>('tunai');
  const [cashReceivedStr, setCashReceivedStr] = useState('');
  const [checkoutError, setCheckoutError] = useState<string | null>(null);

  const [activeSnapPaymentId, setActiveSnapPaymentId] = useState<number | null>(null);
  const [activeReceiptOrderId, setActiveReceiptOrderId] = useState<number | null>(null);
  const [toastBanner, setToastBanner] = useState<{
    tone: 'matcha' | 'berry';
    title: string;
    detail: string;
  } | null>(null);

  // Ctrl+K shortcut for Command Search Modal
  useEffect(() => {
    const handleKey = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setCommandOpen((prev) => !prev);
      }
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, []);

  // Keep selectedMejaId valid if table becomes occupied
  const availableTables = useMemo(
    () => db.meja.filter((m) => m.status === 'kosong' || m.status === 'reservasi'),
    [db.meja]
  );

  useEffect(() => {
    if (tipe === 'dine_in') {
      const stillAvailable = availableTables.some((m) => m.id_meja === selectedMejaId);
      if (!stillAvailable) {
        setSelectedMejaId(availableTables[0]?.id_meja ?? null);
      }
    }
  }, [tipe, availableTables, selectedMejaId]);

  const filteredMenus = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return db.menu.filter((item) => {
      const matchesCat = selectedCategoryId === 'all' || item.id_kategori === selectedCategoryId;
      const matchesQuery =
        !q ||
        item.nama_menu.toLowerCase().includes(q) ||
        (item.deskripsi ?? '').toLowerCase().includes(q);
      return matchesCat && matchesQuery;
    });
  }, [db.menu, selectedCategoryId, searchQuery]);

  const recipeReadinessByMenuId = useMemo(() => {
    const stockById = new Map(db.stok_bahan.map((b) => [b.id_bahan, b]));
    const map = new Map<number, { ready: boolean; missingName?: string }>();
    for (const m of db.menu) {
      const itemRecipes = db.resep.filter((r) => r.id_menu === m.id_menu);
      let status: { ready: boolean; missingName?: string } = { ready: true };
      for (const r of itemRecipes) {
        const bahan = stockById.get(r.id_bahan);
        if (bahan && bahan.jumlah_stok < r.takaran) {
          status = { ready: false, missingName: bahan.nama_bahan };
          break;
        }
      }
      map.set(m.id_menu, status);
    }
    return map;
  }, [db.menu, db.resep, db.stok_bahan]);

  const addToCart = (menu: MenuItem) => {
    if (menu.status === 'habis') return;
    setCart((prev) => {
      const existing = prev.find((c) => c.menu.id_menu === menu.id_menu);
      if (existing) {
        return prev.map((c) =>
          c.menu.id_menu === menu.id_menu ? { ...c, qty: c.qty + 1 } : c
        );
      }
      return [...prev, { menu, qty: 1, catatan: '' }];
    });
  };

  const updateCartQty = (menuId: number, delta: number) => {
    setCart((prev) =>
      prev
        .map((c) => (c.menu.id_menu === menuId ? { ...c, qty: c.qty + delta } : c))
        .filter((c) => c.qty > 0)
    );
  };

  const updateCartNote = (menuId: number, note: string) => {
    setCart((prev) =>
      prev.map((c) => (c.menu.id_menu === menuId ? { ...c, catatan: note.slice(0, 255) } : c))
    );
  };

  const totalItems = cart.reduce((sum, item) => sum + item.qty, 0);
  const totalAmount = cart.reduce((sum, item) => sum + item.menu.harga * item.qty, 0);

  const openCheckout = () => {
    if (cart.length === 0) return;
    if (tipe === 'dine_in' && !selectedMejaId) {
      setToastBanner({
        tone: 'berry',
        title: 'Pilih Meja Terlebih Dahulu',
        detail: 'Pesanan Dine-In memerlukan meja yang berstatus Kosong atau Reservasi.',
      });
      return;
    }
    setPaymentMethod('tunai');
    setCashReceivedStr(String(totalAmount));
    setCheckoutError(null);
    setCheckoutOpen(true);
  };

  const parsedCash = Number.parseFloat(cashReceivedStr) || 0;
  const cashChange = Math.max(0, parsedCash - totalAmount);

  const [checkoutSubmitting, setCheckoutSubmitting] = useState(false);

  const handleConfirmPayment = async (e: React.FormEvent) => {
    e.preventDefault();
    if (checkoutSubmitting) return;
    setCheckoutError(null);

    if (paymentMethod === 'tunai') {
      if (parsedCash < totalAmount) {
        setCheckoutError(
          `Jumlah bayar (${formatRupiah(parsedCash)}) kurang dari total tagihan (${formatRupiah(
            totalAmount
          )}).`
        );
        return;
      }

      setCheckoutSubmitting(true);
      const result = await createOrderAndPayCash({
        tipe,
        id_meja: tipe === 'dine_in' ? selectedMejaId : null,
        id_pelanggan: selectedPelangganId,
        catatan: orderCatatan,
        items: cart,
        jumlah_bayar: parsedCash,
      });
      setCheckoutSubmitting(false);

      if (!result.ok || !result.pesanan) {
        setCheckoutError(result.error ?? 'Gagal menyimpan transaksi tunai ke database.');
        return;
      }

      const stocks = result.deductedStocks ?? [];
      const stockNote =
        stocks.length > 0
          ? stocks.map((s) => `${s.nama_bahan} -${s.berkurang} ${s.satuan}`).join(', ')
          : 'Tidak ada potongan bahan';

      setCart([]);
      setOrderCatatan('');
      setCheckoutOpen(false);
      setMobileCartOpen(false);
      setActiveReceiptOrderId(result.pesanan.id_pesanan);
      setToastBanner({
        tone: 'matcha',
        title: `Transaksi ${result.pesanan.kode_pesanan} Lunas`,
        detail: `Tersimpan di MySQL. Stok terpotong otomatis: ${stockNote}`,
      });
      return;
    }

    setCheckoutSubmitting(true);
    const result = await createOrderWithMidtrans({
      tipe,
      id_meja: tipe === 'dine_in' ? selectedMejaId : null,
      id_pelanggan: selectedPelangganId,
      catatan: orderCatatan,
      items: cart,
      metode: paymentMethod,
    });
    setCheckoutSubmitting(false);

    if (!result.ok || !result.pembayaran) {
      setCheckoutError(result.error ?? 'Gagal membuat transaksi Midtrans Sandbox.');
      return;
    }

    setCart([]);
    setOrderCatatan('');
    setCheckoutOpen(false);
    setMobileCartOpen(false);
    setActiveSnapPaymentId(result.pembayaran.id_pembayaran);
  };

  const renderCartPanelContent = (isModal = false) => (
    <div className="flex h-full min-h-0 flex-col">
      <div className="shrink-0 border-b-2 border-[#292524] pb-2.5">
        <div className="flex items-center justify-between gap-2">
          {isModal ? (
            <span className="text-xs font-bold uppercase tracking-wide text-[#57534E]">
              Pengaturan Layanan & Pelanggan
            </span>
          ) : (
            <h2 className="text-2xl text-[#292524]">Keranjang Pesanan</h2>
          )}
          <div className="flex items-center gap-2">
            {cart.length > 0 && (
              <button
                type="button"
                onClick={() => setCart([])}
                className="rounded-[8px_3px_8px_3px] border border-[#B91C1C] bg-[#FEE2E2] px-2.5 py-1 text-xs font-bold text-[#B91C1C] hover:bg-[#FECACA]"
              >
                Kosongkan
              </button>
            )}
            <span className="rounded-[8px_3px_8px_3px] border border-[#292524] bg-white px-2.5 py-0.5 text-xs font-bold tabular-nums">
              {totalItems} item
            </span>
          </div>
        </div>

        {/* Service Type Toggle: dine_in vs takeaway */}
        <div className="mt-3 grid grid-cols-2 gap-2" role="group" aria-label="Tipe layanan">
          <button
            type="button"
            onClick={() => setTipe('dine_in')}
            className={`flex min-h-11 items-center justify-center gap-1.5 rounded-[10px_4px_10px_4px] border-2 border-[#292524] px-3 py-2 text-xs font-bold transition-colors ${
              tipe === 'dine_in' ? 'bg-[#292524] text-white' : 'bg-white text-[#292524]'
            }`}
          >
            <IconArmchair size={16} stroke={1.85} />
            <span>Dine-In</span>
          </button>
          <button
            type="button"
            onClick={() => setTipe('takeaway')}
            className={`flex min-h-11 items-center justify-center gap-1.5 rounded-[10px_4px_10px_4px] border-2 border-[#292524] px-3 py-2 text-xs font-bold transition-colors ${
              tipe === 'takeaway' ? 'bg-[#292524] text-white' : 'bg-white text-[#292524]'
            }`}
          >
            <IconShoppingBag size={16} stroke={1.85} />
            <span>Takeaway</span>
          </button>
        </div>

        {/* Table & Customer Selection */}
        <div className="mt-3 grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-1">
          {tipe === 'dine_in' && (
            <div>
              <label
                htmlFor="pos-select-meja"
                className="mb-1 block text-xs font-semibold text-[#57534E]"
              >
                Nomor Meja Tersedia
              </label>
              {availableTables.length === 0 ? (
                <p className="rounded-[8px_3px_8px_3px] border border-[#B91C1C] bg-[#FEE2E2] px-2.5 py-2 text-xs font-semibold text-[#B91C1C]">
                  Semua meja terisi. Selesaikan pesanan atau pilih Takeaway.
                </p>
              ) : (
                <select
                  id="pos-select-meja"
                  value={selectedMejaId ?? ''}
                  onChange={(e) => setSelectedMejaId(Number(e.target.value))}
                  className="sketch-input min-h-11 w-full px-3 py-2 text-xs font-semibold"
                >
                  {availableTables.map((m) => (
                    <option key={m.id_meja} value={m.id_meja}>
                      Meja {m.nomor_meja} ({m.kapasitas} kursi -{' '}
                      {m.status === 'reservasi' ? 'Reservasi' : 'Kosong'})
                    </option>
                  ))}
                </select>
              )}
            </div>
          )}

          <div>
            <label
              htmlFor="pos-select-pelanggan"
              className="mb-1 block text-xs font-semibold text-[#57534E]"
            >
              Pelanggan
            </label>
            <select
              id="pos-select-pelanggan"
              value={selectedPelangganId ?? ''}
              onChange={(e) =>
                setSelectedPelangganId(e.target.value ? Number(e.target.value) : null)
              }
              className="sketch-input min-h-11 w-full px-3 py-2 text-xs font-semibold"
            >
              <option value="">Pelanggan Walk-in (Tanpa Data)</option>
              {db.pelanggan.map((p) => (
                <option key={p.id_pelanggan} value={p.id_pelanggan}>
                  {p.nama} {p.no_telepon ? `(${p.no_telepon})` : ''}
                </option>
              ))}
            </select>
          </div>
        </div>
      </div>

      {/* Cart Items (Scrollable Area) */}
      <div className="min-h-0 flex-1 overflow-y-auto py-3 pr-1 space-y-2.5 overscroll-contain">
        {cart.length === 0 ? (
          <ViewState
            variant="empty"
            title="Keranjang Masih Kosong"
            description="Pilih menu di sebelah kiri untuk mulai mencatat pesanan baru."
          />
        ) : (
          cart.map((item) => (
            <div
              key={item.menu.id_menu}
              className="rounded-[12px_4px_12px_4px] border-2 border-[#292524] bg-white p-3"
            >
              <div className="flex items-start justify-between gap-2">
                <div className="min-w-0">
                  <p className="text-sm font-bold text-[#292524]">{item.menu.nama_menu}</p>
                  <p className="text-xs tabular-nums text-[#57534E]">
                    {formatRupiah(item.menu.harga)} x {item.qty} ={' '}
                    <strong className="text-[#292524]">
                      {formatRupiah(item.menu.harga * item.qty)}
                    </strong>
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => updateCartQty(item.menu.id_menu, -item.qty)}
                  aria-label={`Hapus ${item.menu.nama_menu} dari keranjang`}
                  className="flex h-11 w-11 shrink-0 items-center justify-center rounded-md border border-[#292524] bg-[#FEE2E2] text-[#B91C1C]"
                >
                  <IconTrash size={16} stroke={1.85} />
                </button>
              </div>

              <div className="mt-2.5 flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => updateCartQty(item.menu.id_menu, -1)}
                    aria-label={`Kurangi jumlah ${item.menu.nama_menu}`}
                    className="flex h-11 w-11 items-center justify-center rounded-[8px_3px_8px_3px] border-2 border-[#292524] bg-[#FAF7F2] text-[#292524]"
                  >
                    <IconMinus size={16} stroke={2} />
                  </button>
                  <span className="min-w-8 text-center text-sm font-bold tabular-nums">
                    {item.qty}
                  </span>
                  <button
                    type="button"
                    onClick={() => updateCartQty(item.menu.id_menu, 1)}
                    aria-label={`Tambah jumlah ${item.menu.nama_menu}`}
                    className="flex h-11 w-11 items-center justify-center rounded-[8px_3px_8px_3px] border-2 border-[#292524] bg-[#FAF7F2] text-[#292524]"
                  >
                    <IconPlus size={16} stroke={2} />
                  </button>
                </div>

                <div className="relative flex-1">
                  <IconNote
                    size={14}
                    stroke={1.85}
                    className="pointer-events-none absolute left-2.5 top-1/2 -translate-y-1/2 text-[#57534E]"
                  />
                  <input
                    type="text"
                    maxLength={255}
                    value={item.catatan}
                    onChange={(e) => updateCartNote(item.menu.id_menu, e.target.value)}
                    placeholder="Catatan: less sugar..."
                    aria-label={`Catatan untuk ${item.menu.nama_menu}`}
                    className="sketch-input min-h-11 w-full py-1.5 pl-8 pr-2.5 text-xs"
                  />
                </div>
              </div>
            </div>
          ))
        )}
      </div>

      {/* Footer Checkout (Pinned Fixed at Bottom) */}
      <div className="shrink-0 border-t-2 border-[#292524] bg-[#F3EDE2] pt-3 space-y-2.5">
        <div>
          <label htmlFor="order-note" className="mb-1 block text-xs font-semibold text-[#57534E]">
            Catatan Umum Pesanan
          </label>
          <input
            id="order-note"
            type="text"
            value={orderCatatan}
            onChange={(e) => setOrderCatatan(e.target.value)}
            placeholder="Contoh: bungkus terpisah, sajikan bersamaan"
            className="sketch-input min-h-11 w-full px-3 py-2 text-xs"
          />
        </div>

        <div className="flex items-center justify-between pt-1">
          <span className="text-sm font-semibold text-[#57534E]">Total Tagihan</span>
          <span className="text-2xl font-extrabold tabular-nums text-[#292524]">
            {formatRupiah(totalAmount)}
          </span>
        </div>

        <button
          type="button"
          disabled={cart.length === 0}
          onClick={openCheckout}
          className="sketch-btn flex min-h-12 w-full items-center justify-center gap-2 bg-[#C2410C] px-4 py-3 text-base font-bold text-white"
        >
          <IconCash size={20} stroke={1.85} />
          <span>Bayar & Buat Pesanan</span>
        </button>
      </div>
    </div>
  );

  return (
    <div className="space-y-4 pb-28 lg:pb-0">
      {toastBanner && (
        <div
          role="status"
          className={`sketch-card-flat flex items-start justify-between gap-3 p-3.5 ${
            toastBanner.tone === 'matcha'
              ? 'border-[#15803D] bg-[#DCFCE7] text-[#15803D]'
              : 'border-[#B91C1C] bg-[#FEE2E2] text-[#B91C1C]'
          }`}
        >
          <div className="flex items-start gap-2.5">
            <IconCheck size={20} stroke={2} className="mt-0.5 shrink-0" />
            <div>
              <p className="text-sm font-bold">{toastBanner.title}</p>
              <p className="text-xs">{toastBanner.detail}</p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => setToastBanner(null)}
            aria-label="Tutup notifikasi"
            className="flex h-11 w-11 shrink-0 items-center justify-center rounded-md border border-current"
          >
            <IconX size={16} stroke={1.85} />
          </button>
        </div>
      )}

      <div className="grid grid-cols-1 gap-5 lg:grid-cols-12 lg:items-start">
        {/* Left: Menu Catalog */}
        <div className="space-y-4 lg:col-span-7 xl:col-span-8">
          <div className="sketch-card p-4">
            <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
              <div>
                <h1 className="text-3xl leading-none text-[#292524]">Katalog Menu Kasir</h1>
                <p className="mt-1 text-xs text-[#57534E]">
                  Ketuk item tersedia untuk menambahkan ke keranjang pesanan.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setCommandOpen(true)}
                className="sketch-btn inline-flex min-h-11 items-center gap-2 bg-[#FAF7F2] px-3.5 py-2 text-xs font-bold text-[#292524]"
              >
                <IconSearch size={16} stroke={1.85} />
                <span>Cari Cepat (Ctrl+K)</span>
              </button>
            </div>

            {/* Search + Category Tabs */}
            <div className="mt-4 space-y-3">
              <div className="relative">
                <IconSearch
                  size={18}
                  stroke={1.85}
                  className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-[#57534E]"
                />
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Cari kopi, teh, steak, atau pastry..."
                  aria-label="Cari menu"
                  className="sketch-input min-h-11 w-full py-2 pl-10 pr-4 text-sm"
                />
              </div>

              <div
                className="flex flex-wrap gap-2"
                role="tablist"
                aria-label="Filter kategori menu"
              >
                <button
                  type="button"
                  role="tab"
                  aria-selected={selectedCategoryId === 'all'}
                  onClick={() => setSelectedCategoryId('all')}
                  className={`min-h-11 rounded-[10px_4px_10px_4px] border-2 border-[#292524] px-3.5 py-2 text-sm font-semibold transition-colors ${
                    selectedCategoryId === 'all'
                      ? 'bg-[#C2410C] text-white'
                      : 'bg-white text-[#292524] hover:bg-[#F3EDE2]'
                  }`}
                >
                  Semua ({db.menu.length})
                </button>
                {db.kategori_menu.map((kat) => {
                  const count = db.menu.filter((m) => m.id_kategori === kat.id_kategori).length;
                  const active = selectedCategoryId === kat.id_kategori;
                  return (
                    <button
                      key={kat.id_kategori}
                      type="button"
                      role="tab"
                      aria-selected={active}
                      onClick={() => setSelectedCategoryId(kat.id_kategori)}
                      className={`min-h-11 rounded-[10px_4px_10px_4px] border-2 border-[#292524] px-3.5 py-2 text-sm font-semibold transition-colors ${
                        active
                          ? 'bg-[#C2410C] text-white'
                          : 'bg-white text-[#292524] hover:bg-[#F3EDE2]'
                      }`}
                    >
                      <span className="font-sketch text-base">{kat.nama_kategori}</span>{' '}
                      <span className="text-xs opacity-85">({count})</span>
                    </button>
                  );
                })}
              </div>
            </div>
          </div>

          {/* Menu Grid */}
          {filteredMenus.length === 0 ? (
            <ViewState
              variant="empty"
              title="Menu Tidak Ditemukan"
              description="Tidak ada menu yang sesuai dengan kata kunci atau kategori yang dipilih."
              actionLabel="Tampilkan Semua Menu"
              onAction={() => {
                setSearchQuery('');
                setSelectedCategoryId('all');
              }}
            />
          ) : (
            <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2 xl:grid-cols-3">
              {filteredMenus.map((item) => {
                const kat = db.kategori_menu.find((k) => k.id_kategori === item.id_kategori);
                const art = getCategoryIllustration(kat?.nama_kategori ?? '');
                const inCart = cart.find((c) => c.menu.id_menu === item.id_menu);
                const isSoldOut = item.status === 'habis';
                const readiness = recipeReadinessByMenuId.get(item.id_menu) ?? { ready: true };

                return (
                  <button
                    key={item.id_menu}
                    type="button"
                    disabled={isSoldOut}
                    onClick={() => addToCart(item)}
                    className={`sketch-card relative flex flex-col justify-between p-4 text-left transition-transform ${
                      isSoldOut
                        ? 'cursor-not-allowed bg-[#F3EDE2] opacity-80'
                        : 'hover:-translate-y-0.5 active:translate-y-0.5'
                    }`}
                  >
                    {isSoldOut && (
                      <span className="sketch-stamp absolute right-3 top-3 bg-[#FEE2E2] px-2.5 py-0.5 font-sketch text-base font-bold text-[#B91C1C]">
                        Habis
                      </span>
                    )}

                    <div>
                      <div className="flex items-start justify-between gap-2">
                        <span className="text-xs font-semibold text-[#57534E]">
                          {kat?.nama_kategori ?? 'Menu'}
                        </span>
                        {inCart && (
                          <span className="rounded-[6px_2px_6px_2px] border border-[#292524] bg-[#C2410C] px-2 py-0.5 text-xs font-bold tabular-nums text-white">
                            {inCart.qty} di keranjang
                          </span>
                        )}
                      </div>

                      <div className="mt-2 flex items-center gap-3">
                        {art && (
                          <img
                            src={art}
                            alt=""
                            aria-hidden="true"
                            className="h-12 w-12 shrink-0 object-contain"
                          />
                        )}
                        <div className="min-w-0">
                          <h3 className="text-xl leading-snug text-[#292524]">{item.nama_menu}</h3>
                          <p className="text-base font-extrabold tabular-nums text-[#C2410C]">
                            {formatRupiah(item.harga)}
                          </p>
                        </div>
                      </div>

                      {item.deskripsi && (
                        <p className="mt-2 line-clamp-2 text-xs text-[#57534E]">
                          {item.deskripsi}
                        </p>
                      )}
                    </div>

                    <div className="mt-3 flex items-center justify-between border-t border-dashed border-[#292524] pt-2.5 text-xs">
                      {!readiness.ready ? (
                        <span className="font-semibold text-[#B45309]">
                          Bahan menipis: {readiness.missingName}
                        </span>
                      ) : (
                        <span className="text-[#57534E]">Resep terhubung ke stok</span>
                      )}
                      {!isSoldOut && (
                        <span className="inline-flex items-center gap-1 font-bold text-[#292524]">
                          <IconPlus size={14} stroke={2} />
                          <span>Tambah</span>
                        </span>
                      )}
                    </div>
                  </button>
                );
              })}
            </div>
          )}
        </div>

        {/* Right: Desktop/Tablet Landscape Split Cart Panel */}
        <aside className="hidden lg:block lg:col-span-5 xl:col-span-4 lg:sticky lg:top-5">
          <div className="sketch-paper flex h-[calc(100dvh-2.5rem)] flex-col overflow-hidden p-4">
            {renderCartPanelContent()}
          </div>
        </aside>
      </div>

      {/* Mobile Bottom Cart Bar (never covers content because pb-28 is set) */}
      <div className="fixed inset-x-0 bottom-0 z-30 border-t-2 border-[#292524] bg-[#F3EDE2] p-3 pb-[calc(0.75rem+env(safe-area-inset-bottom))] lg:hidden no-print">
        <div className="mx-auto flex max-w-2xl items-center justify-between gap-3">
          <div>
            <p className="text-xs font-semibold text-[#57534E]">{totalItems} item di keranjang</p>
            <p className="text-lg font-extrabold tabular-nums text-[#292524]">
              {formatRupiah(totalAmount)}
            </p>
          </div>
          <button
            type="button"
            onClick={() => setMobileCartOpen(true)}
            className="sketch-btn inline-flex min-h-11 items-center gap-2 bg-[#C2410C] px-4 py-2 text-sm font-bold text-white"
          >
            <IconCoffee size={18} stroke={1.85} />
            <span>Lihat Keranjang</span>
          </button>
        </div>
      </div>

      {/* Mobile Cart Drawer Modal */}
      <SketchModal
        open={mobileCartOpen}
        onClose={() => setMobileCartOpen(false)}
        title="Keranjang Pesanan"
        subtitle="Atur jumlah, catatan item, dan lanjutkan ke pembayaran"
        maxWidthClass="max-w-lg"
        bodyScrollable={false}
      >
        <div className="flex h-[78dvh] sm:h-[74dvh] max-h-full min-h-0 flex-col bg-[#F3EDE2] rounded-[12px_4px_12px_4px] border-2 border-[#292524] p-3">
          {renderCartPanelContent(true)}
        </div>
      </SketchModal>

      {/* Checkout Payment Modal */}
      <SketchModal
        open={checkoutOpen}
        onClose={() => setCheckoutOpen(false)}
        title="Pembayaran Pesanan"
        subtitle={`Total tagihan ${formatRupiah(totalAmount)} untuk ${totalItems} item`}
        maxWidthClass="max-w-lg"
      >
        <form onSubmit={handleConfirmPayment} className="space-y-4">
          <div className="rounded-[10px_4px_12px_4px] border-2 border-[#292524] bg-[#F3EDE2] p-3.5 text-sm">
            <div className="flex justify-between">
              <span className="text-[#57534E]">Layanan</span>
              <span className="font-bold">
                {tipe === 'dine_in'
                  ? `Dine-In (Meja ${
                      db.meja.find((m) => m.id_meja === selectedMejaId)?.nomor_meja ?? '-'
                    })`
                  : 'Takeaway'}
              </span>
            </div>
            <div className="mt-1 flex justify-between">
              <span className="text-[#57534E]">Total Tagihan</span>
              <span className="text-lg font-extrabold tabular-nums text-[#C2410C]">
                {formatRupiah(totalAmount)}
              </span>
            </div>
          </div>

          <div>
            <p className="mb-2 text-sm font-bold text-[#292524]">Pilih Metode Pembayaran</p>
            <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
              {[
                { id: 'tunai', label: 'Tunai', Icon: IconCash },
                { id: 'qris', label: 'QRIS', Icon: IconQrcode },
                { id: 'ewallet', label: 'E-Wallet', Icon: IconDeviceMobile },
                { id: 'debit', label: 'Kartu Debit', Icon: IconCreditCard },
                { id: 'kredit', label: 'Kartu Kredit', Icon: IconToolsKitchen2 },
              ].map(({ id, label, Icon }) => {
                const active = paymentMethod === id;
                return (
                  <button
                    key={id}
                    type="button"
                    onClick={() => {
                      setPaymentMethod(id as MetodePembayaran);
                      setCheckoutError(null);
                    }}
                    className={`flex min-h-11 items-center justify-center gap-1.5 rounded-[10px_4px_10px_4px] border-2 border-[#292524] px-3 py-2 text-xs font-bold transition-colors ${
                      active ? 'bg-[#292524] text-white' : 'bg-white text-[#292524]'
                    }`}
                  >
                    <Icon size={16} stroke={1.85} />
                    <span>{label}</span>
                  </button>
                );
              })}
            </div>
          </div>

          {paymentMethod === 'tunai' ? (
            <div className="space-y-3 rounded-[12px_4px_12px_4px] border-2 border-[#292524] bg-white p-4">
              <div>
                <label
                  htmlFor="cash-received"
                  className="mb-1.5 block text-sm font-semibold text-[#292524]"
                >
                  Jumlah Uang Tunai Diterima
                </label>
                <input
                  id="cash-received"
                  type="number"
                  min={0}
                  step={500}
                  value={cashReceivedStr}
                  onChange={(e) => setCashReceivedStr(e.target.value)}
                  className="sketch-input min-h-11 w-full px-3.5 py-2 text-base font-bold tabular-nums"
                />
              </div>

              <div className="flex flex-wrap gap-2">
                {[totalAmount, 50000, 100000, 150000, 200000].map((preset, idx) => (
                  <button
                    key={`${preset}-${idx}`}
                    type="button"
                    onClick={() => setCashReceivedStr(String(preset))}
                    className="min-h-11 rounded-[8px_3px_8px_3px] border border-[#292524] bg-[#FAF7F2] px-3 py-1.5 text-xs font-bold tabular-nums text-[#292524] hover:bg-[#F3EDE2]"
                  >
                    {idx === 0 ? 'Uang Pas' : formatRupiah(preset)}
                  </button>
                ))}
              </div>

              <div className="flex items-center justify-between border-t border-dashed border-[#292524] pt-2.5">
                <span className="text-sm font-semibold text-[#57534E]">Kembalian</span>
                <span className="text-xl font-extrabold tabular-nums text-[#15803D]">
                  {formatRupiah(cashChange)}
                </span>
              </div>
            </div>
          ) : (
            <div className="rounded-[12px_4px_12px_4px] border-2 border-[#292524] bg-[#FEF3C7] p-4 text-xs text-[#292524]">
              <p className="font-bold">Gateway Pembayaran Digital (Midtrans Snap Sandbox)</p>
              <p className="mt-1 text-[#57534E]">
                Pesanan akan dibuat berstatus awal <strong>Pending</strong>. Setelah jendela Midtrans
                Snap terbuka, Anda dapat mensimulasikan pembayaran Lunas (Settlement) atau Gagal
                (Expire).
              </p>
            </div>
          )}

          {checkoutError && (
            <p
              role="alert"
              className="rounded-[8px_3px_8px_3px] border border-[#B91C1C] bg-[#FEE2E2] px-3 py-2 text-xs font-semibold text-[#B91C1C]"
            >
              {checkoutError}
            </p>
          )}

          <div className="flex justify-end gap-2.5 pt-1">
            <button
              type="button"
              onClick={() => setCheckoutOpen(false)}
              className="sketch-btn min-h-11 bg-white px-4 py-2 text-sm font-semibold text-[#292524]"
            >
              Batal
            </button>
            <button
              type="submit"
              disabled={checkoutSubmitting}
              className="sketch-btn inline-flex min-h-11 items-center gap-2 bg-[#C2410C] px-5 py-2 text-sm font-bold text-white"
            >
              <IconCheck size={18} stroke={2} />
              <span>
                {checkoutSubmitting
                  ? 'Memproses...'
                  : paymentMethod === 'tunai'
                    ? 'Selesaikan Pembayaran Tunai'
                    : 'Buka Midtrans Snap Sandbox'}
              </span>
            </button>
          </div>
        </form>
      </SketchModal>

      {/* Command Search Modal (Ctrl+K) */}
      <CommandSearchModal
        open={commandOpen}
        onClose={() => setCommandOpen(false)}
        onSelectMenu={(m) => addToCart(m)}
        onSelectCustomer={(c: Pelanggan) => {
          setSelectedPelangganId(c.id_pelanggan);
          setToastBanner({
            tone: 'matcha',
            title: `Pelanggan dipilih: ${c.nama}`,
            detail: c.no_telepon ? `Kontak: ${c.no_telepon}` : 'Pelanggan terdaftar.',
          });
        }}
      />

      {/* Midtrans Snap Simulator Modal */}
      <MidtransSnapModal
        open={activeSnapPaymentId !== null}
        onClose={() => setActiveSnapPaymentId(null)}
        pembayaranId={activeSnapPaymentId}
        onSettled={(pesananId, stockNote) => {
          setActiveSnapPaymentId(null);
          setActiveReceiptOrderId(pesananId);
          setToastBanner({
            tone: 'matcha',
            title: 'Pembayaran Digital Dikonfirmasi (Lunas)',
            detail: `Stok terpotong otomatis: ${stockNote}`,
          });
        }}
        onFailed={() => {
          setActiveSnapPaymentId(null);
          setToastBanner({
            tone: 'berry',
            title: 'Pembayaran Gagal / Kedaluwarsa',
            detail: 'Pesanan dibatalkan, meja dikosongkan, dan stok bahan tidak dipotong.',
          });
        }}
      />

      {/* Thermal Receipt Preview Modal */}
      <ReceiptModal
        open={activeReceiptOrderId !== null}
        onClose={() => setActiveReceiptOrderId(null)}
        pesananId={activeReceiptOrderId}
      />
    </div>
  );
};
