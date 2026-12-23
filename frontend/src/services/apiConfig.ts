export const ENV_CONFIG = {
  apiBaseUrl: import.meta.env.VITE_API_BASE_URL || '/api',
  midtransClientKey: import.meta.env.VITE_MIDTRANS_CLIENT_KEY || 'SB-Mid-client-DEMO_KEY',
  captchaSiteKey: import.meta.env.VITE_CAPTCHA_SITE_KEY || '1x00000000000000000000AA',
  demoMode: (import.meta.env.VITE_DEMO_MODE ?? 'true') !== 'false',
};

export const API_ENDPOINTS = {
  authLogin: '/auth/login',
  kasirList: '/kasir',
  mejaList: '/meja',
  kategoriList: '/kategori-menu',
  menuList: '/menu',
  resepList: '/resep',
  stokBahanList: '/stok-bahan',
  pelangganList: '/pelanggan',
  pesananList: '/pesanan',
  midtransCreate: '/payments/midtrans/create',
  midtransWebhook: '/payments/midtrans/webhook',
} as const;
