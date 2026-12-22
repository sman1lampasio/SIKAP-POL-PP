import React, { useState } from 'react';
import { Moon, Settings2, Sun } from 'lucide-react';
import { APP_YEAR, DEFAULT_BIDANG } from '../data/defaults';
import { getGasUrl, loginApi, setGasUrl, type StoredSession } from '../services/api';
import type { UserRole } from '../types/sikap';

interface LoginViewProps {
  theme: 'light' | 'dark';
  onToggleTheme: () => void;
  onLoginSuccess: (session: StoredSession) => void;
}

const ROLE_OPTIONS: Array<{ value: UserRole; label: string }> = [
  { value: 'admin', label: 'Admin (akses penuh)' },
  { value: 'operator', label: 'Operator bidang' },
  { value: 'keuangan', label: 'Keuangan (BKU & LRA)' },
  { value: 'verifikator', label: 'Verifikator & SAKIP' },
  { value: 'pimpinan', label: 'Pimpinan (hanya baca)' },
];

export function LoginView({ theme, onToggleTheme, onLoginSuccess }: LoginViewProps) {
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [localRole, setLocalRole] = useState<UserRole>('admin');
  const [localBidang, setLocalBidang] = useState('');
  const [showServer, setShowServer] = useState(false);
  const [gasUrlInput, setGasUrlInput] = useState(() => getGasUrl());
  const [activeUrl, setActiveUrl] = useState(() => getGasUrl());
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const handleSaveServer = () => {
    setGasUrl(gasUrlInput);
    setActiveUrl(gasUrlInput.trim());
    setShowServer(false);
    setError('');
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError('');
    try {
      const session = await loginApi({
        username: username || (activeUrl ? '' : 'Admin Satpol PP'),
        password,
        localRole,
        localBidang,
      });
      onLoginSuccess(session);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal masuk.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-[var(--bg)] text-[var(--fg)] flex flex-col">
      <header className="border-b border-[var(--line)] bg-[#0d47a1] text-white">
        <div className="mx-auto flex max-w-6xl items-center justify-between gap-4 px-5 py-4">
          <div className="flex items-center gap-3 min-w-0">
            <div className="flex shrink-0 items-center gap-2 rounded-lg bg-white px-2.5 py-1.5">
              <img
                src="/logos/sulteng.png"
                alt="Lambang Provinsi Sulawesi Tengah"
                referrerPolicy="no-referrer"
                className="h-9 w-auto object-contain"
              />
              <img
                src="/logos/satpolpp.png"
                alt="Lambang Satuan Polisi Pamong Praja"
                referrerPolicy="no-referrer"
                className="h-9 w-auto object-contain"
              />
            </div>
            <div className="min-w-0">
              <h1 className="truncate font-display text-base font-bold leading-tight sm:text-lg">
                SIKAP Satpol PP Provinsi Sulawesi Tengah
              </h1>
              <p className="truncate text-xs text-white/80">
                Sistem Informasi Kinerja, Anggaran, dan Pelaporan · Tahun {APP_YEAR}
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onToggleTheme}
            className="inline-flex shrink-0 items-center gap-1.5 rounded-lg border border-white/25 bg-white/10 px-3 py-2 text-xs font-semibold text-white transition hover:bg-white/20 whitespace-nowrap"
          >
            {theme === 'dark' ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
            <span>{theme === 'dark' ? 'Terang' : 'Gelap'}</span>
          </button>
        </div>
      </header>

      <main className="flex flex-1 items-center justify-center px-4 py-12">
        <div className="w-full max-w-md rounded-xl border border-[var(--line)] bg-[var(--surface)] p-7 shadow-sm">
          <div className="mb-6">
            <h2 className="font-display text-xl font-bold text-[var(--fg)]">Masuk SIKAP</h2>
            <p className="mt-1 text-sm text-[var(--muted)]">
              {activeUrl
                ? 'Terhubung ke Google Apps Script Web App.'
                : 'Mode penyimpanan lokal aktif di browser. Anda dapat menghubungkan Google Sheets kapan saja.'}
            </p>
          </div>

          <form onSubmit={handleSubmit} className="space-y-4">
            <label className="block space-y-1.5 text-xs font-semibold text-[var(--muted)]">
              <span>Nama pengguna</span>
              <input
                value={username}
                onChange={(e) => setUsername(e.target.value)}
                autoComplete="username"
                placeholder={activeUrl ? 'Contoh: admin' : 'Admin Satpol PP'}
                required={Boolean(activeUrl)}
                className="w-full rounded-lg border border-[var(--line)] bg-[var(--surface)] px-3.5 py-2.5 text-sm font-normal text-[var(--fg)] outline-none focus:border-[var(--accent)]"
              />
            </label>

            {activeUrl ? (
              <label className="block space-y-1.5 text-xs font-semibold text-[var(--muted)]">
                <span>Kata sandi</span>
                <input
                  type="password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  autoComplete="current-password"
                  required
                  className="w-full rounded-lg border border-[var(--line)] bg-[var(--surface)] px-3.5 py-2.5 text-sm font-normal text-[var(--fg)] outline-none focus:border-[var(--accent)]"
                />
              </label>
            ) : (
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <label className="block space-y-1.5 text-xs font-semibold text-[var(--muted)]">
                  <span>Peran</span>
                  <select
                    value={localRole}
                    onChange={(e) => setLocalRole(e.target.value as UserRole)}
                    className="w-full rounded-lg border border-[var(--line)] bg-[var(--surface)] px-3 py-2.5 text-sm font-normal text-[var(--fg)] outline-none focus:border-[var(--accent)]"
                  >
                    {ROLE_OPTIONS.map((opt) => (
                      <option key={opt.value} value={opt.value}>
                        {opt.label}
                      </option>
                    ))}
                  </select>
                </label>

                {localRole === 'operator' && (
                  <label className="block space-y-1.5 text-xs font-semibold text-[var(--muted)]">
                    <span>Bidang</span>
                    <select
                      value={localBidang}
                      onChange={(e) => setLocalBidang(e.target.value)}
                      className="w-full rounded-lg border border-[var(--line)] bg-[var(--surface)] px-3 py-2.5 text-sm font-normal text-[var(--fg)] outline-none focus:border-[var(--accent)]"
                    >
                      <option value="">Semua bidang</option>
                      {Object.keys(DEFAULT_BIDANG).map((b) => (
                        <option key={b} value={b}>
                          {b}
                        </option>
                      ))}
                    </select>
                  </label>
                )}
              </div>
            )}

            {error && (
              <p role="alert" className="text-sm font-medium text-[var(--bad)]">
                {error}
              </p>
            )}

            <button
              type="submit"
              disabled={loading}
              className="w-full rounded-lg bg-[var(--accent)] px-4 py-2.5 text-sm font-semibold text-[var(--accent-fg)] transition hover:brightness-110 disabled:opacity-60"
            >
              {loading ? 'Memeriksa…' : 'Masuk'}
            </button>
          </form>

          <div className="mt-5 border-t border-[var(--line)] pt-4">
            <button
              type="button"
              onClick={() => setShowServer((v) => !v)}
              className="inline-flex items-center gap-1.5 text-xs font-semibold text-[var(--muted)] hover:text-[var(--fg)]"
            >
              <Settings2 className="h-3.5 w-3.5" />
              <span>Pengaturan URL Google Apps Script</span>
            </button>

            {showServer && (
              <div className="mt-3 space-y-2.5">
                <label className="block space-y-1 text-xs text-[var(--muted)]">
                  <span>URL Web App (/exec) — kosongkan untuk mode lokal</span>
                  <input
                    type="url"
                    value={gasUrlInput}
                    onChange={(e) => setGasUrlInput(e.target.value)}
                    placeholder="https://script.google.com/macros/s/.../exec"
                    className="w-full rounded-lg border border-[var(--line)] bg-[var(--surface)] px-3 py-2 text-xs text-[var(--fg)] outline-none focus:border-[var(--accent)]"
                  />
                </label>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={handleSaveServer}
                    className="rounded-lg bg-[var(--surface-soft)] px-3 py-1.5 text-xs font-semibold text-[var(--fg)] hover:bg-[var(--accent-soft)]"
                  >
                    Simpan URL
                  </button>
                  {gasUrlInput && (
                    <button
                      type="button"
                      onClick={() => {
                        setGasUrlInput('');
                        setGasUrl('');
                        setActiveUrl('');
                        setShowServer(false);
                      }}
                      className="text-xs font-semibold text-[var(--muted)] hover:text-[var(--bad)]"
                    >
                      Kembali ke mode lokal
                    </button>
                  )}
                </div>
              </div>
            )}
          </div>
        </div>
      </main>
    </div>
  );
}
