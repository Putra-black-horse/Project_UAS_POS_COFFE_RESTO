import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import {
  CaptchaChallenge,
  CartItem,
  Kasir,
  MenuItem,
  MetodePembayaran,
  PaymentGatewayConfig,
  Pelanggan,
  Pembayaran,
  PeranKasir,
  Pesanan,
  PosDatabaseState,
  SecurityThrottleState,
  StatusMeja,
  StatusPesanan,
  StokBahan,
  TipePesanan,
} from '../types/pos';
import { ApiError, apiRequest, getStoredToken, setStoredToken } from '../services/apiClient';
import { ENV_CONFIG } from '../services/apiConfig';

interface LoginResult {
  ok: boolean;
  httpStatus: 200 | 400 | 401 | 403 | 429 | 0;
  message: string;
  requireCaptcha: boolean;
  lockedUntil: number | null;
}

interface ActionResult {
  ok: boolean;
  error?: string;
}

interface StockDeductionSummary {
  nama_bahan: string;
  satuan: string;
  berkurang: number;
  sisa: number;
}

interface CreateOrderResult {
  ok: boolean;
  error?: string;
  pesanan?: Pesanan;
  pembayaran?: Pembayaran;
  deductedStocks?: StockDeductionSummary[];
}

interface PosContextValue {
  db: PosDatabaseState;
  currentUser: Kasir | null;
  isBootstrapping: boolean;
  backendError: string | null;
  paymentConfig: PaymentGatewayConfig;
  throttle: SecurityThrottleState;
  requireCaptcha: boolean;
  isLocked: boolean;
  lockRemainingMs: number;
  fetchCaptcha: () => Promise<CaptchaChallenge>;
  refreshBootstrap: () => Promise<void>;
  login: (
    username: string,
    password: string,
    captchaToken?: string | null,
    captchaAnswer?: string
  ) => Promise<LoginResult>;
  logout: () => void;
  resetSecurityThrottle: (username?: string) => Promise<void>;
  createOrderAndPayCash: (params: {
    tipe: TipePesanan;
    id_meja: number | null;
    id_pelanggan: number | null;
    catatan: string;
    items: CartItem[];
    jumlah_bayar: number;
  }) => Promise<CreateOrderResult>;
  createOrderWithMidtrans: (params: {
    tipe: TipePesanan;
    id_meja: number | null;
    id_pelanggan: number | null;
    catatan: string;
    items: CartItem[];
    metode: Exclude<MetodePembayaran, 'tunai'>;
  }) => Promise<CreateOrderResult>;
  simulateMidtransWebhook: (
    id_pembayaran: number,
    outcome: 'settlement' | 'expire' | 'deny'
  ) => Promise<{ pembayaran: Pembayaran; deductedStocks: StockDeductionSummary[] } | null>;
  updateOrderStatus: (id_pesanan: number, nextStatus: StatusPesanan) => Promise<ActionResult>;
  deletePesanan: (id_pesanan: number) => Promise<ActionResult>;
  addMeja: (nomor_meja: string, kapasitas: number) => Promise<ActionResult>;
  updateMeja: (
    id_meja: number,
    payload: { nomor_meja: string; kapasitas: number; status: StatusMeja }
  ) => Promise<ActionResult>;
  updateMejaStatus: (id_meja: number, status: StatusMeja) => Promise<ActionResult>;
  deleteMeja: (id_meja: number) => Promise<ActionResult>;
  addKategori: (nama_kategori: string, deskripsi: string) => Promise<ActionResult>;
  updateKategori: (
    id_kategori: number,
    nama_kategori: string,
    deskripsi: string
  ) => Promise<ActionResult>;
  deleteKategori: (id_kategori: number) => Promise<ActionResult>;
  addMenu: (payload: Omit<MenuItem, 'id_menu'>) => Promise<ActionResult>;
  updateMenu: (payload: MenuItem) => Promise<ActionResult>;
  toggleMenuStatus: (id_menu: number) => Promise<ActionResult>;
  deleteMenu: (id_menu: number) => Promise<ActionResult>;
  saveMenuRecipes: (
    id_menu: number,
    entries: Array<{ id_bahan: number; takaran: number }>
  ) => Promise<ActionResult>;
  addBahan: (payload: Omit<StokBahan, 'id_bahan'>) => Promise<ActionResult>;
  updateBahan: (payload: StokBahan) => Promise<ActionResult>;
  restockBahan: (
    id_bahan: number,
    qtyAdded: number,
    newHargaBeli?: number
  ) => Promise<ActionResult>;
  deleteBahan: (id_bahan: number) => Promise<ActionResult>;
  addPelanggan: (payload: Omit<Pelanggan, 'id_pelanggan'>) => Promise<ActionResult>;
  updatePelanggan: (payload: Pelanggan) => Promise<ActionResult>;
  deletePelanggan: (id_pelanggan: number) => Promise<ActionResult>;
  addKasir: (payload: {
    nama: string;
    username: string;
    password: string;
    peran: PeranKasir;
  }) => Promise<ActionResult>;
  updateKasir: (
    id_kasir: number,
    payload: { nama: string; peran: PeranKasir }
  ) => Promise<ActionResult>;
  toggleKasirStatus: (id_kasir: number) => Promise<ActionResult>;
  updateKasirPassword: (id_kasir: number, password: string) => Promise<ActionResult>;
  deleteKasir: (id_kasir: number) => Promise<ActionResult>;
  resetDemoData: () => Promise<ActionResult>;
}

const EMPTY_DB: PosDatabaseState = {
  pelanggan: [],
  kasir: [],
  meja: [],
  kategori_menu: [],
  stok_bahan: [],
  menu: [],
  pesanan: [],
  detail_pesanan: [],
  pembayaran: [],
  resep: [],
  audit_logs: [],
};

const DEFAULT_PAYMENT_CONFIG: PaymentGatewayConfig = {
  mode: 'sandbox_demo',
  is_live_sandbox_configured: false,
  client_key: ENV_CONFIG.midtransClientKey,
  snap_js_url: 'https://app.sandbox.midtrans.com/snap/snap.js',
  snap_api_url: 'https://app.sandbox.midtrans.com/snap/v1/transactions',
};

const PosContext = createContext<PosContextValue | null>(null);

export const PosProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [db, setDb] = useState<PosDatabaseState>(EMPTY_DB);
  const [currentUser, setCurrentUser] = useState<Kasir | null>(null);
  const [isBootstrapping, setIsBootstrapping] = useState<boolean>(true);
  const [backendError, setBackendError] = useState<string | null>(null);
  const [paymentConfig, setPaymentConfig] = useState<PaymentGatewayConfig>(DEFAULT_PAYMENT_CONFIG);
  const [throttle, setThrottle] = useState<SecurityThrottleState>({
    failedAttempts: 0,
    lastFailedAt: null,
    lockedUntil: null,
  });
  const [nowMs, setNowMs] = useState<number>(() => Date.now());

  const refreshBootstrap = useCallback(async () => {
    const snapshot = await apiRequest<PosDatabaseState>('/bootstrap', { method: 'GET' });
    setDb(snapshot);
    setBackendError(null);
  }, []);

  const loadPaymentConfig = useCallback(async () => {
    try {
      const cfg = await apiRequest<PaymentGatewayConfig>('/payments/config', {
        method: 'GET',
        auth: false,
      });
      setPaymentConfig(cfg);
    } catch {
      // Keep default config if server is temporarily offline
    }
  }, []);

  useEffect(() => {
    let active = true;
    const init = async () => {
      await loadPaymentConfig();
      const token = getStoredToken();
      if (!token) {
        if (active) setIsBootstrapping(false);
        return;
      }
      try {
        const meRes = await apiRequest<{ user: Kasir }>('/auth/me', { method: 'GET' });
        const snapshot = await apiRequest<PosDatabaseState>('/bootstrap', { method: 'GET' });
        if (active) {
          setCurrentUser(meRes.user);
          setDb(snapshot);
          setBackendError(null);
        }
      } catch (err) {
        if (err instanceof ApiError && err.status === 401) {
          setStoredToken(null);
        } else if (err instanceof ApiError && active) {
          setBackendError(err.message);
        }
      } finally {
        if (active) setIsBootstrapping(false);
      }
    };
    void init();
    return () => {
      active = false;
    };
  }, [loadPaymentConfig]);

  useEffect(() => {
    if (!throttle.lockedUntil) return;
    const timer = window.setInterval(() => {
      const current = Date.now();
      setNowMs(current);
      if (throttle.lockedUntil && current >= throttle.lockedUntil) {
        setThrottle({ failedAttempts: 0, lastFailedAt: null, lockedUntil: null });
      }
    }, 1000);
    return () => window.clearInterval(timer);
  }, [throttle.lockedUntil]);

  const lockRemainingMs = useMemo(() => {
    if (!throttle.lockedUntil) return 0;
    return Math.max(0, throttle.lockedUntil - nowMs);
  }, [throttle.lockedUntil, nowMs]);

  const isLocked = lockRemainingMs > 0;
  const requireCaptcha = throttle.failedAttempts >= 3 && !isLocked;

  const fetchCaptcha = useCallback(async (): Promise<CaptchaChallenge> => {
    return apiRequest<CaptchaChallenge>('/auth/captcha', { method: 'GET', auth: false });
  }, []);

  const login = async (
    username: string,
    password: string,
    captchaToken?: string | null,
    captchaAnswer?: string
  ): Promise<LoginResult> => {
    try {
      const res = await apiRequest<{ access_token: string; user: Kasir }>('/auth/login', {
        method: 'POST',
        auth: false,
        body: JSON.stringify({
          username,
          password,
          captcha_token: captchaToken ?? null,
          captcha_answer: captchaAnswer ?? null,
        }),
      });

      setStoredToken(res.access_token);
      setCurrentUser(res.user);
      setThrottle({ failedAttempts: 0, lastFailedAt: null, lockedUntil: null });
      await refreshBootstrap();
      await loadPaymentConfig();

      return {
        ok: true,
        httpStatus: 200,
        message: 'Berhasil masuk ke sistem kasir.',
        requireCaptcha: false,
        lockedUntil: null,
      };
    } catch (err) {
      if (err instanceof ApiError) {
        const lockedStr =
          typeof err.payload.locked_until === 'string' ? err.payload.locked_until : null;
        const lockedMs = lockedStr ? new Date(lockedStr).getTime() : null;
        const fails =
          typeof err.payload.failed_attempts === 'number'
            ? err.payload.failed_attempts
            : throttle.failedAttempts;

        setThrottle({
          failedAttempts: fails,
          lastFailedAt: Date.now(),
          lockedUntil: lockedMs && !Number.isNaN(lockedMs) ? lockedMs : null,
        });
        setNowMs(Date.now());

        return {
          ok: false,
          httpStatus: (err.status as 400 | 401 | 403 | 429 | 0) || 401,
          message: err.message,
          requireCaptcha: Boolean(err.payload.require_captcha),
          lockedUntil: lockedMs,
        };
      }
      return {
        ok: false,
        httpStatus: 0,
        message: 'Terjadi kesalahan saat menghubungi server login.',
        requireCaptcha: false,
        lockedUntil: null,
      };
    }
  };

  const logout = () => {
    setStoredToken(null);
    setCurrentUser(null);
    setDb(EMPTY_DB);
  };

  const resetSecurityThrottle = async (username?: string) => {
    try {
      await apiRequest('/auth/reset-throttle', {
        method: 'POST',
        auth: false,
        body: JSON.stringify({ username: username ?? '' }),
      });
    } catch {
      // Ignore if offline
    }
    setThrottle({ failedAttempts: 0, lastFailedAt: null, lockedUntil: null });
    setNowMs(Date.now());
  };

  const wrapAction = async (fn: () => Promise<void>): Promise<ActionResult> => {
    try {
      await fn();
      await refreshBootstrap();
      return { ok: true };
    } catch (err) {
      return {
        ok: false,
        error: err instanceof Error ? err.message : 'Operasi gagal dijalankan.',
      };
    }
  };

  const createOrderAndPayCash: PosContextValue['createOrderAndPayCash'] = async ({
    tipe,
    id_meja,
    id_pelanggan,
    catatan,
    items,
    jumlah_bayar,
  }) => {
    try {
      const res = await apiRequest<{
        pesanan: Pesanan;
        pembayaran: Pembayaran;
        deducted_stocks: StockDeductionSummary[];
      }>('/pesanan/cash', {
        method: 'POST',
        body: JSON.stringify({
          tipe,
          id_meja: tipe === 'dine_in' ? id_meja : null,
          id_pelanggan,
          catatan,
          jumlah_bayar,
          items: items.map((i) => ({
            id_menu: i.menu.id_menu,
            qty: i.qty,
            catatan: i.catatan,
          })),
        }),
      });
      await refreshBootstrap();
      return {
        ok: true,
        pesanan: res.pesanan,
        pembayaran: res.pembayaran,
        deductedStocks: res.deducted_stocks,
      };
    } catch (err) {
      return {
        ok: false,
        error: err instanceof Error ? err.message : 'Gagal membuat transaksi tunai.',
      };
    }
  };

  const createOrderWithMidtrans: PosContextValue['createOrderWithMidtrans'] = async ({
    tipe,
    id_meja,
    id_pelanggan,
    catatan,
    items,
    metode,
  }) => {
    try {
      const res = await apiRequest<{
        pesanan: Pesanan;
        pembayaran: Pembayaran;
      }>('/payments/midtrans/create', {
        method: 'POST',
        body: JSON.stringify({
          tipe,
          id_meja: tipe === 'dine_in' ? id_meja : null,
          id_pelanggan,
          catatan,
          metode,
          items: items.map((i) => ({
            id_menu: i.menu.id_menu,
            qty: i.qty,
            catatan: i.catatan,
          })),
        }),
      });
      await refreshBootstrap();
      return {
        ok: true,
        pesanan: res.pesanan,
        pembayaran: res.pembayaran,
        deductedStocks: [],
      };
    } catch (err) {
      return {
        ok: false,
        error: err instanceof Error ? err.message : 'Gagal membuat transaksi Midtrans.',
      };
    }
  };

  const simulateMidtransWebhook: PosContextValue['simulateMidtransWebhook'] = async (
    id_pembayaran,
    outcome
  ) => {
    const res = await apiRequest<{
      pembayaran: Pembayaran;
      deducted_stocks: StockDeductionSummary[];
    }>('/payments/midtrans/simulate', {
      method: 'POST',
      body: JSON.stringify({ id_pembayaran, outcome }),
    });
    await refreshBootstrap();
    return { pembayaran: res.pembayaran, deductedStocks: res.deducted_stocks };
  };

  const updateOrderStatus = (id_pesanan: number, nextStatus: StatusPesanan) =>
    wrapAction(async () => {
      await apiRequest(`/pesanan/${id_pesanan}/status`, {
        method: 'PATCH',
        body: JSON.stringify({ status: nextStatus }),
      });
    });

  const deletePesanan = (id_pesanan: number) =>
    wrapAction(async () => {
      await apiRequest(`/pesanan/${id_pesanan}`, { method: 'DELETE' });
    });

  const addMeja = (nomor_meja: string, kapasitas: number) =>
    wrapAction(async () => {
      await apiRequest('/meja', {
        method: 'POST',
        body: JSON.stringify({ nomor_meja, kapasitas }),
      });
    });

  const updateMeja = (
    id_meja: number,
    payload: { nomor_meja: string; kapasitas: number; status: StatusMeja }
  ) =>
    wrapAction(async () => {
      await apiRequest(`/meja/${id_meja}`, {
        method: 'PUT',
        body: JSON.stringify(payload),
      });
    });

  const updateMejaStatus = (id_meja: number, status: StatusMeja) =>
    wrapAction(async () => {
      await apiRequest(`/meja/${id_meja}/status`, {
        method: 'PATCH',
        body: JSON.stringify({ status }),
      });
    });

  const deleteMeja = (id_meja: number) =>
    wrapAction(async () => {
      await apiRequest(`/meja/${id_meja}`, { method: 'DELETE' });
    });

  const addKategori = (nama_kategori: string, deskripsi: string) =>
    wrapAction(async () => {
      await apiRequest('/kategori-menu', {
        method: 'POST',
        body: JSON.stringify({ nama_kategori, deskripsi }),
      });
    });

  const updateKategori = (id_kategori: number, nama_kategori: string, deskripsi: string) =>
    wrapAction(async () => {
      await apiRequest(`/kategori-menu/${id_kategori}`, {
        method: 'PUT',
        body: JSON.stringify({ nama_kategori, deskripsi }),
      });
    });

  const deleteKategori = (id_kategori: number) =>
    wrapAction(async () => {
      await apiRequest(`/kategori-menu/${id_kategori}`, { method: 'DELETE' });
    });

  const addMenu = (payload: Omit<MenuItem, 'id_menu'>) =>
    wrapAction(async () => {
      await apiRequest('/menu', { method: 'POST', body: JSON.stringify(payload) });
    });

  const updateMenu = (payload: MenuItem) =>
    wrapAction(async () => {
      await apiRequest(`/menu/${payload.id_menu}`, {
        method: 'PUT',
        body: JSON.stringify(payload),
      });
    });

  const toggleMenuStatus = (id_menu: number) =>
    wrapAction(async () => {
      await apiRequest(`/menu/${id_menu}/status`, { method: 'PATCH', body: JSON.stringify({}) });
    });

  const deleteMenu = (id_menu: number) =>
    wrapAction(async () => {
      await apiRequest(`/menu/${id_menu}`, { method: 'DELETE' });
    });

  const saveMenuRecipes = (
    id_menu: number,
    entries: Array<{ id_bahan: number; takaran: number }>
  ) =>
    wrapAction(async () => {
      await apiRequest(`/menu/${id_menu}/resep`, {
        method: 'PUT',
        body: JSON.stringify({ entries }),
      });
    });

  const addBahan = (payload: Omit<StokBahan, 'id_bahan'>) =>
    wrapAction(async () => {
      await apiRequest('/stok-bahan', { method: 'POST', body: JSON.stringify(payload) });
    });

  const updateBahan = (payload: StokBahan) =>
    wrapAction(async () => {
      await apiRequest(`/stok-bahan/${payload.id_bahan}`, {
        method: 'PUT',
        body: JSON.stringify(payload),
      });
    });

  const restockBahan = (id_bahan: number, qtyAdded: number, newHargaBeli?: number) =>
    wrapAction(async () => {
      await apiRequest(`/stok-bahan/${id_bahan}/restock`, {
        method: 'POST',
        body: JSON.stringify({ qty_added: qtyAdded, harga_beli: newHargaBeli }),
      });
    });

  const deleteBahan = (id_bahan: number) =>
    wrapAction(async () => {
      await apiRequest(`/stok-bahan/${id_bahan}`, { method: 'DELETE' });
    });

  const addPelanggan = (payload: Omit<Pelanggan, 'id_pelanggan'>) =>
    wrapAction(async () => {
      await apiRequest('/pelanggan', { method: 'POST', body: JSON.stringify(payload) });
    });

  const updatePelanggan = (payload: Pelanggan) =>
    wrapAction(async () => {
      await apiRequest(`/pelanggan/${payload.id_pelanggan}`, {
        method: 'PUT',
        body: JSON.stringify(payload),
      });
    });

  const deletePelanggan = (id_pelanggan: number) =>
    wrapAction(async () => {
      await apiRequest(`/pelanggan/${id_pelanggan}`, { method: 'DELETE' });
    });

  const addKasir = (payload: {
    nama: string;
    username: string;
    password: string;
    peran: PeranKasir;
  }) =>
    wrapAction(async () => {
      await apiRequest('/kasir', { method: 'POST', body: JSON.stringify(payload) });
    });

  const updateKasir = (id_kasir: number, payload: { nama: string; peran: PeranKasir }) =>
    wrapAction(async () => {
      await apiRequest(`/kasir/${id_kasir}`, {
        method: 'PUT',
        body: JSON.stringify(payload),
      });
    });

  const toggleKasirStatus = (id_kasir: number) =>
    wrapAction(async () => {
      await apiRequest(`/kasir/${id_kasir}/status`, { method: 'PATCH' });
    });

  const updateKasirPassword = (id_kasir: number, password: string) =>
    wrapAction(async () => {
      await apiRequest(`/kasir/${id_kasir}/password`, {
        method: 'PATCH',
        body: JSON.stringify({ password }),
      });
    });

  const deleteKasir = (id_kasir: number) =>
    wrapAction(async () => {
      await apiRequest(`/kasir/${id_kasir}`, { method: 'DELETE' });
    });

  const resetDemoData = () =>
    wrapAction(async () => {
      await apiRequest('/demo/reset', { method: 'POST' });
    });

  return (
    <PosContext.Provider
      value={{
        db,
        currentUser,
        isBootstrapping,
        backendError,
        paymentConfig,
        throttle,
        requireCaptcha,
        isLocked,
        lockRemainingMs,
        fetchCaptcha,
        refreshBootstrap,
        login,
        logout,
        resetSecurityThrottle,
        createOrderAndPayCash,
        createOrderWithMidtrans,
        simulateMidtransWebhook,
        updateOrderStatus,
        deletePesanan,
        addMeja,
        updateMeja,
        updateMejaStatus,
        deleteMeja,
        addKategori,
        updateKategori,
        deleteKategori,
        addMenu,
        updateMenu,
        toggleMenuStatus,
        deleteMenu,
        saveMenuRecipes,
        addBahan,
        updateBahan,
        restockBahan,
        deleteBahan,
        addPelanggan,
        updatePelanggan,
        deletePelanggan,
        addKasir,
        updateKasir,
        toggleKasirStatus,
        updateKasirPassword,
        deleteKasir,
        resetDemoData,
      }}
    >
      {children}
    </PosContext.Provider>
  );
};

export function usePos(): PosContextValue {
  const ctx = useContext(PosContext);
  if (!ctx) throw new Error('usePos harus digunakan di dalam PosProvider');
  return ctx;
}
