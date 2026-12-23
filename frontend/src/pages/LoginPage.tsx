import React, { useEffect, useState } from 'react';
import {
  IconAlertTriangle,
  IconBook,
  IconCheck,
  IconEye,
  IconEyeOff,
  IconKey,
  IconLoader2,
  IconLock,
  IconRefresh,
  IconShieldLock,
  IconUserCheck,
} from '@tabler/icons-react';
import { usePos } from '../context/PosContext';
import { formatCountdown } from '../utils/format';
import restoLogo from '../assets/Resto_Logo.png';

interface LoginPageProps {
  onOpenWalkthrough: () => void;
}

export const LoginPage: React.FC<LoginPageProps> = ({ onOpenWalkthrough }) => {
  const {
    login,
    fetchCaptcha,
    throttle,
    requireCaptcha,
    isLocked,
    lockRemainingMs,
    resetSecurityThrottle,
  } = usePos();

  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  // Adaptive hand-drawn CAPTCHA state (issued by Flask server)
  const [captchaChallenge, setCaptchaChallenge] = useState<{
    a: number;
    b: number;
    challenge_token: string;
  }>({
    a: 4,
    b: 3,
    challenge_token: '',
  });
  const [captchaAnswer, setCaptchaAnswer] = useState('');
  const [captchaChecked, setCaptchaChecked] = useState(false);

  const regenerateCaptcha = async () => {
    try {
      const challenge = await fetchCaptcha();
      setCaptchaChallenge(challenge);
    } catch {
      // Keep previous values if offline
    }
    setCaptchaAnswer('');
    setCaptchaChecked(false);
  };

  useEffect(() => {
    if (requireCaptcha) {
      void regenerateCaptcha();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [requireCaptcha]);

  const isCaptchaValid =
    !requireCaptcha ||
    (captchaChecked &&
      Boolean(captchaChallenge.challenge_token) &&
      Number.parseInt(captchaAnswer.trim(), 10) === captchaChallenge.a + captchaChallenge.b);

  const handleAutofill = (role: 'kasir' | 'admin') => {
    if (role === 'kasir') {
      setUsername('kasir1');
      setPassword('demo123');
    } else {
      setUsername('admin');
      setPassword('admin123');
    }
    setErrorMessage(null);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (submitting) return;

    if (!username.trim() || !password) {
      setErrorMessage('Mohon isi username dan kata sandi terlebih dahulu.');
      return;
    }

    if (requireCaptcha && !captchaChecked) {
      setErrorMessage('Centang kotak verifikasi dan isi jawaban CAPTCHA terlebih dahulu.');
      return;
    }

    setSubmitting(true);
    setErrorMessage(null);
    const result = await login(
      username,
      password,
      requireCaptcha ? captchaChallenge.challenge_token : null,
      requireCaptcha ? captchaAnswer : undefined
    );
    setSubmitting(false);

    if (!result.ok) {
      setErrorMessage(result.message);
      if (result.requireCaptcha) {
        void regenerateCaptcha();
      }
    }
  };

  return (
    <div className="min-h-dvh bg-[#FAF7F2] px-4 py-6 sm:px-6 sm:py-10 flex flex-col justify-center">
      <div className="mx-auto w-full max-w-4xl grid grid-cols-1 gap-6 lg:grid-cols-12 lg:items-stretch">
        {/* Left: Brand Identity & Mode Demo Card */}
        <section className="sketch-paper flex flex-col justify-between p-6 lg:col-span-5">
          <div>
            <div className="flex items-center gap-3">
              <img
                src={restoLogo}
                alt="Ilustrasi sketsa Kopi Sketsa POS"
                className="h-16 w-16 shrink-0 object-contain"
              />
              <div>
                <h1 className="text-3xl leading-none text-[#292524]">Kopi Sketsa POS</h1>
                <p className="mt-1 text-sm text-[#57534E]">
                  Kasir Kafe, Meja & Inventori Berbasis Resep
                </p>
              </div>
            </div>

            <div className="mt-6 rounded-[12px_4px_14px_4px] border-2 border-[#292524] bg-white p-4">
              <div className="flex items-center justify-between gap-2">
                <h2 className="text-xl text-[#292524]">Mode Demo Publik</h2>
                <span className="rounded-[6px_2px_6px_2px] border border-[#292524] bg-[#FEF3C7] px-2 py-0.5 text-xs font-semibold text-[#B45309]">
                  Siap Uji
                </span>
              </div>
              <p className="mt-1.5 text-xs leading-relaxed text-[#57534E]">
                Gunakan tombol isi otomatis di bawah untuk mencoba alur kasir maupun pengelolaan
                menu, resep, dan laporan pemilik.
              </p>

              <div className="mt-3 space-y-2">
                <button
                  type="button"
                  onClick={() => handleAutofill('kasir')}
                  className="sketch-btn flex min-h-11 w-full items-center justify-center gap-2 bg-[#C2410C] px-3 py-2 text-sm font-semibold text-white"
                >
                  <IconKey size={18} stroke={1.85} />
                  <span>Isi Akun Kasir Demo</span>
                </button>

                <button
                  type="button"
                  onClick={() => handleAutofill('admin')}
                  className="sketch-btn flex min-h-11 w-full items-center justify-center gap-2 bg-white px-3 py-2 text-sm font-semibold text-[#292524]"
                >
                  <IconUserCheck size={18} stroke={1.85} />
                  <span>Isi Akun Admin / Pemilik</span>
                </button>
              </div>

              <div className="mt-3 border-t border-dashed border-[#292524] pt-2.5 text-xs text-[#57534E] space-y-1">
                <p>
                  Kasir: <code className="font-semibold text-[#292524]">kasir1 / demo123</code>
                </p>
                <p>
                  Admin: <code className="font-semibold text-[#292524]">admin / admin123</code>
                </p>
              </div>
            </div>
          </div>

          <div className="mt-5 pt-4 border-t-2 border-dashed border-[#292524]">
            <button
              type="button"
              onClick={onOpenWalkthrough}
              className="sketch-btn flex min-h-11 w-full items-center justify-center gap-2 bg-[#FAF7F2] px-4 py-2 text-sm font-semibold text-[#292524]"
            >
              <IconBook size={18} stroke={1.85} />
              <span>Buka Panduan Skenario Demo</span>
            </button>
          </div>
        </section>

        {/* Right: Login Form with Adaptive CAPTCHA & Lockout */}
        <section className="sketch-card flex flex-col justify-center p-6 sm:p-8 lg:col-span-7">
          <div className="mb-5">
            <h2 className="text-3xl text-[#292524]">Masuk Sesi Kasir</h2>
            <p className="mt-1 text-sm text-[#57534E]">
              Masukkan kredensial petugas kasir aktif untuk membuka meja dan transaksi.
            </p>
          </div>

          {isLocked && (
            <div
              role="alert"
              className="mb-4 rounded-[12px_4px_12px_4px] border-2 border-[#B91C1C] bg-[#FEE2E2] p-4 text-[#B91C1C]"
            >
              <div className="flex items-start gap-2.5">
                <IconLock size={20} stroke={2} className="mt-0.5 shrink-0" />
                <div className="flex-1">
                  <p className="text-sm font-bold">
                    Akses Login Dikunci Sementara (HTTP 429 Too Many Requests)
                  </p>
                  <p className="mt-1 text-xs">
                    Batas 5 kali percobaan gagal dalam 5 menit terlampaui. Sisa waktu tunggu:{' '}
                    <strong className="tabular-nums">{formatCountdown(lockRemainingMs)}</strong>
                  </p>
                  <button
                    type="button"
                    onClick={() => {
                      void resetSecurityThrottle(username);
                      setErrorMessage(null);
                    }}
                    className="sketch-btn mt-3 inline-flex min-h-11 items-center gap-1.5 bg-white px-3 py-1.5 text-xs font-semibold text-[#292524]"
                  >
                    <IconRefresh size={15} stroke={1.85} />
                    <span>Reset Simulasi Lockout (Khusus Penguji Demo)</span>
                  </button>
                </div>
              </div>
            </div>
          )}

          {errorMessage && !isLocked && (
            <div
              role="alert"
              className="mb-4 flex items-start gap-2.5 rounded-[10px_4px_12px_4px] border-2 border-[#B91C1C] bg-[#FEE2E2] px-3.5 py-3 text-sm text-[#B91C1C]"
            >
              <IconAlertTriangle size={18} stroke={2} className="mt-0.5 shrink-0" />
              <div>
                <p className="font-semibold">{errorMessage}</p>
                {throttle.failedAttempts > 0 && (
                  <p className="mt-0.5 text-xs">
                    Percobaan gagal tercatat: {throttle.failedAttempts} dari 5 batas aman.
                  </p>
                )}
              </div>
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-4" noValidate>
            <div>
              <label
                htmlFor="login-username"
                className="mb-1.5 block text-sm font-semibold text-[#292524]"
              >
                Username Petugas
              </label>
              <input
                id="login-username"
                type="text"
                autoComplete="username"
                disabled={isLocked || submitting}
                value={username}
                onChange={(e) => setUsername(e.target.value)}
                placeholder="Contoh: kasir1"
                className="sketch-input min-h-11 w-full px-3.5 py-2.5 text-sm"
              />
            </div>

            <div>
              <label
                htmlFor="login-password"
                className="mb-1.5 block text-sm font-semibold text-[#292524]"
              >
                Kata Sandi
              </label>
              <div className="relative flex items-center">
                <input
                  id="login-password"
                  type={showPassword ? 'text' : 'password'}
                  autoComplete="current-password"
                  disabled={isLocked || submitting}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Masukkan kata sandi"
                  className="sketch-input min-h-11 w-full py-2.5 pl-3.5 pr-12 text-sm"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((prev) => !prev)}
                  aria-label={showPassword ? 'Sembunyikan kata sandi' : 'Tampilkan kata sandi'}
                  className="absolute right-1 flex h-10 w-10 items-center justify-center rounded-md text-[#57534E] hover:text-[#292524]"
                >
                  {showPassword ? (
                    <IconEyeOff size={18} stroke={1.85} />
                  ) : (
                    <IconEye size={18} stroke={1.85} />
                  )}
                </button>
              </div>
            </div>

            {/* Adaptive CAPTCHA Card triggered at >= 3 failed attempts */}
            {requireCaptcha && (
              <div className="rounded-[14px_4px_16px_5px] border-2 border-[#292524] bg-[#FEF3C7] p-4">
                <div className="flex items-start gap-2.5">
                  <IconShieldLock size={22} stroke={1.85} className="mt-0.5 shrink-0 text-[#B45309]" />
                  <div className="flex-1">
                    <h3 className="text-xl leading-tight text-[#292524]">
                      Verifikasi Keamanan Diperlukan
                    </h3>
                    <p className="mt-0.5 text-xs text-[#57534E]">
                      Terdeteksi {throttle.failedAttempts} percobaan gagal berturut-turut. Selesaikan
                      verifikasi CAPTCHA adaptif sebelum melanjutkan.
                    </p>

                    <div className="mt-3 flex flex-col gap-2.5 sm:flex-row sm:items-center sm:justify-between rounded-[10px_4px_10px_4px] border-2 border-[#292524] bg-white p-3">
                      <label className="flex min-h-11 cursor-pointer items-center gap-2.5 text-sm font-semibold text-[#292524]">
                        <input
                          type="checkbox"
                          checked={captchaChecked}
                          onChange={(e) => setCaptchaChecked(e.target.checked)}
                          className="h-5 w-5 accent-[#C2410C]"
                        />
                        <span>Saya bukan bot</span>
                      </label>

                      <div className="flex items-center gap-2">
                        <span className="text-sm font-bold tabular-nums text-[#292524]">
                          {captchaChallenge.a} + {captchaChallenge.b} =
                        </span>
                        <input
                          type="number"
                          inputMode="numeric"
                          aria-label="Jawaban verifikasi CAPTCHA"
                          value={captchaAnswer}
                          onChange={(e) => setCaptchaAnswer(e.target.value)}
                          placeholder="?"
                          className="sketch-input h-11 w-16 px-2 text-center text-sm font-bold tabular-nums"
                        />
                        <button
                          type="button"
                          onClick={() => void regenerateCaptcha()}
                          aria-label="Muat ulang tantangan CAPTCHA"
                          className="flex h-11 w-11 items-center justify-center rounded-md border border-[#292524] bg-[#FAF7F2] text-[#292524]"
                        >
                          <IconRefresh size={16} stroke={1.85} />
                        </button>
                      </div>
                    </div>

                    {isCaptchaValid && (
                      <p className="mt-2 inline-flex items-center gap-1 text-xs font-semibold text-[#15803D]">
                        <IconCheck size={14} stroke={2} />
                        <span>Verifikasi CAPTCHA siap dikirim</span>
                      </p>
                    )}
                  </div>
                </div>
              </div>
            )}

            <button
              type="submit"
              disabled={isLocked || submitting}
              className="sketch-btn flex min-h-12 w-full items-center justify-center gap-2 bg-[#C2410C] px-5 py-3 text-base font-bold text-white"
            >
              {submitting ? (
                <>
                  <IconLoader2 size={20} stroke={1.85} className="animate-spin" />
                  <span>Memeriksa Kredensial...</span>
                </>
              ) : (
                <span>Masuk ke Meja Kasir</span>
              )}
            </button>
          </form>

          <p className="mt-5 text-xs text-[#57534E]">
            Catatan keamanan: pesan gagal diseragamkan untuk mencegah enumerasi akun, dan seluruh
            upaya masuk dicatat pada log audit keamanan.
          </p>
        </section>
      </div>
    </div>
  );
};
