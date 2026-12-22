import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { Copy, LogOut, Moon, RefreshCw, Sun } from 'lucide-react';
import { BkuLraView } from './components/BkuLraView';
import { LkjipView } from './components/LkjipView';
import { LoginView } from './components/LoginView';
import { DeadlineGlyph, ProgressBar, StatusLabel } from './components/StatusText';
import {
  APP_YEAR,
  BULAN,
  createEmptyState,
  DEFAULT_BIDANG,
  DEFAULT_MASTER_DATA,
  PERLU_HAK,
  SAKIP_KOMPONEN,
  TGL_BATAS,
  TRIWULAN,
} from './data/defaults';
import {
  fetchBootstrapApi,
  loadSession,
  saveBatchApi,
  saveRecordApi,
  saveSession,
  type StoredSession,
} from './services/api';
import type { AppStateData, DataCollection, MasterData, TabId } from './types/sikap';
import {
  aggSubs,
  bidKey,
  calcSakip,
  calcSub,
  countLate,
  DEADLINE_META,
  dueMonth,
  dueQuarter,
  dueVerif,
  fmtDateID,
  getDeadlineStatus,
  getVerifStatus,
  num,
  parseAsOf,
  pc,
  predikat,
  rp,
  sakipGrade,
  STATUS_META,
  type Tone,
} from './utils/calculations';

const TABS: Array<{ id: TabId; label: string }> = [
  { id: 'pimpinan', label: 'Ringkasan Pimpinan' },
  { id: 'ringkas', label: 'Penilaian Kinerja' },
  { id: 'input', label: 'Input Bulanan' },
  { id: 'bku', label: 'Upload BKU' },
  { id: 'waktu', label: 'Batas Waktu' },
  { id: 'verif', label: 'Verifikasi' },
  { id: 'sakip', label: 'SAKIP' },
  { id: 'lkjip', label: 'LKJIP' },
];

export default function App() {
  const [theme, setTheme] = useState<'light' | 'dark'>(() => {
    try {
      const saved = localStorage.getItem('sikap-tema');
      if (saved === 'dark' || saved === 'light') return saved;
    } catch {
      // ignore storage errors
    }
    return window.matchMedia?.('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
  });

  useEffect(() => {
    document.documentElement.classList.toggle('dark', theme === 'dark');
    try {
      localStorage.setItem('sikap-tema', theme);
    } catch {
      // ignore storage errors
    }
  }, [theme]);

  const toggleTheme = () => setTheme((prev) => (prev === 'dark' ? 'light' : 'dark'));

  const [session, setSession] = useState<StoredSession | null>(() => loadSession());
  const [BN, setBN] = useState<Record<string, string>>(DEFAULT_BIDANG);
  const [D, setD] = useState<MasterData>(DEFAULT_MASTER_DATA);
  const [state, setState] = useState<AppStateData>(createEmptyState);
  const [tab, setTab] = useState<TabId>('pimpinan');
  const [selectedBidang, setSelectedBidang] = useState('');
  const [upToMonth, setUpToMonth] = useState(12);
  const [filterMode, setFilterMode] = useState<'ok' | 'all'>('ok');
  const [asOfStr, setAsOfStr] = useState(() => new Date().toLocaleDateString('sv-SE'));
  const [statusMsg, setStatusMsg] = useState('');
  const [loading, setLoading] = useState(false);

  // Input Bulanan form state
  const [selSubId, setSelSubId] = useState('s1');
  const [inMonth, setInMonth] = useState(1);
  const [inKinerja, setInKinerja] = useState('');
  const [inKeuangan, setInKeuangan] = useState('');
  const [inBukti, setInBukti] = useState('');
  const [inKendala, setInKendala] = useState('');
  const [inTindak, setInTindak] = useState('');

  // Verifikasi & SAKIP draft maps
  const [verifNotes, setVerifNotes] = useState<Record<string, string>>({});
  const [sakipDrafts, setSakipDrafts] = useState<Record<string, { nilai: string; bukti: string }>>({});
  const [copyExecMsg, setCopyExecMsg] = useState('');

  const loadData = useCallback(async (activeSession: StoredSession) => {
    setLoading(true);
    setStatusMsg('Memuat data…');
    try {
      const boot = await fetchBootstrapApi(activeSession);
      setBN(boot.BN);
      setD(boot.D);
      setState(boot.data);
      setStatusMsg('');
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Gagal memuat data.';
      if (msg.includes('SESI:')) {
        saveSession(null);
        setSession(null);
      } else {
        setStatusMsg(msg);
      }
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (session) void loadData(session);
  }, [session, loadData]);

  // Sync Input Bulanan form when sub/month or stored data changes
  useEffect(() => {
    const rec = state.realisasi[`${selSubId}-${inMonth}`];
    setInKinerja(rec?.kinerja == null ? '' : String(rec.kinerja));
    setInKeuangan(rec?.keuangan == null ? '' : String(rec.keuangan));
    setInBukti(rec?.bukti || '');
    setInKendala(rec?.kendala || '');
    setInTindak(rec?.tindak || '');
  }, [selSubId, inMonth, state.realisasi]);

  const activeBids = useMemo(
    () => (selectedBidang ? [selectedBidang] : Object.keys(BN)),
    [selectedBidang, BN]
  );

  const activeSubs = useMemo(
    () => D.S.filter((s) => activeBids.includes(s.b)),
    [D.S, activeBids]
  );

  useEffect(() => {
    if (activeSubs.length > 0 && !activeSubs.some((s) => s.id === selSubId)) {
      setSelSubId(activeSubs[0].id);
    }
  }, [activeSubs, selSubId]);

  const includeAll = filterMode === 'all';
  const asOfDate = useMemo(() => parseAsOf(asOfStr), [asOfStr]);

  const canEditTab = useCallback(
    (t: TabId) => {
      if (!session) return false;
      const need = PERLU_HAK[t];
      return !need || session.user.hak.includes(need);
    },
    [session]
  );

  const handleSave = async (
    col: DataCollection,
    id: string,
    payload: Record<string, unknown>
  ) => {
    if (!session) return;
    setStatusMsg('Menyimpan…');
    try {
      const saved = await saveRecordApi(session, col, id, payload);
      setState((prev) => ({
        ...prev,
        [col]: {
          ...prev[col],
          [id]: saved,
        },
      }));
      setStatusMsg('Tersimpan.');
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Gagal menyimpan.';
      if (msg.includes('SESI:')) {
        saveSession(null);
        setSession(null);
      } else {
        setStatusMsg(`Gagal menyimpan: ${msg}`);
      }
    }
  };

  const handleSaveBatch = async (
    daftar: Array<[DataCollection, string, Record<string, unknown>]>,
    bulanBKU: number[] | null,
    successMsg: string
  ) => {
    if (!session) return;
    await saveBatchApi(session, daftar, bulanBKU);
    await loadData(session);
    setStatusMsg(successMsg);
  };

  const handleLogout = () => {
    saveSession(null);
    setSession(null);
    setStatusMsg('');
  };

  const summaryData = useMemo(() => {
    const totals = aggSubs(activeSubs, state, upToMonth, includeAll);
    const start = new Date(APP_YEAR, 0, 1).getTime();
    const end = new Date(APP_YEAR + 1, 0, 1).getTime();
    const elapsedPct = Math.max(0, Math.min(1, (asOfDate.getTime() - start) / (end - start))) * 100;

    const counts = { tepat: 0, lambat: 0, belum: 0, jalan: 0, akan: 0 };
    const perBidang: Record<string, { belum: number; menunggu: number }> = {};
    const attention: Array<{
      kind: 'Dikembalikan' | 'Verifikasi terlambat' | 'Kendala';
      sub: (typeof D.S)[number];
      month: number;
      detail: string;
    }> = [];
    let menungguTotal = 0;
    let verifLate = 0;
    let kendalaCount = 0;

    for (const b of activeBids) perBidang[b] = { belum: 0, menunggu: 0 };

    for (const s of activeSubs) {
      for (let m = 1; m <= 12; m++) {
        const dl = getDeadlineStatus(state, s.id, m, asOfDate);
        const id = `${s.id}-${m}`;
        const st = getVerifStatus(state, id);
        const r = state.realisasi[id];
        counts[dl]++;
        if (dl === 'belum') perBidang[s.b].belum++;
        if (st === 'menunggu') {
          perBidang[s.b].menunggu++;
          menungguTotal++;
          if (asOfDate > dueVerif(m)) {
            verifLate++;
            attention.push({
              kind: 'Verifikasi terlambat',
              sub: s,
              month: m,
              detail: `Menunggu keputusan atasan, batas ${fmtDateID(dueVerif(m))}`,
            });
          }
        }
        if (st === 'dikembalikan') {
          attention.push({
            kind: 'Dikembalikan',
            sub: s,
            month: m,
            detail: state.verifikasi[id]?.catatan || '–',
          });
        }
        if (r?.kendala) {
          kendalaCount++;
          attention.push({ kind: 'Kendala', sub: s, month: m, detail: r.kendala });
        }
      }
    }

    const dueCount = counts.tepat + counts.lambat + counts.belum;
    const compliancePct = dueCount ? Math.round((counts.tepat / dueCount) * 100) : null;

    const bidangRows = activeBids.map((b) => {
      const subs = D.S.filter((s) => s.b === b);
      const x = aggSubs(subs, state, upToMonth, includeAll);
      const p = perBidang[b];
      const reasons: string[] = [];
      if (p.belum) reasons.push(`${p.belum} isian melewati batas`);
      if (elapsedPct > 0 && x.cap == null) reasons.push('belum ada data disetujui');
      else if (elapsedPct > 0 && x.cap != null && x.cap < elapsedPct - 15) {
        reasons.push('capaian di bawah laju waktu');
      }
      if (elapsedPct > 0 && x.pu < elapsedPct - 15) reasons.push('serapan di bawah laju waktu');
      if (p.menunggu) reasons.push(`${p.menunggu} menunggu verifikasi`);

      const status: [string, Tone] =
        elapsedPct === 0
          ? ['Belum mulai', 'mut']
          : reasons.length >= 2
          ? ['Perlu perhatian', 'bad']
          : reasons.length
          ? ['Waspada', 'warn']
          : ['Sesuai rencana', 'ok'];

      return { b, subs, x, p, reasons, status };
    });

    const overallStatus: [string, Tone] =
      elapsedPct === 0
        ? ['Belum mulai', 'mut']
        : counts.belum > 0 || (totals.cap != null && totals.cap < elapsedPct - 15) || totals.cap == null
        ? ['Perlu perhatian', 'bad']
        : ['Sesuai rencana', 'ok'];

    const withCap = bidangRows.filter((r) => r.x.cap != null).sort((a, b) => (b.x.cap || 0) - (a.x.cap || 0));
    const bullets: string[] = [];
    bullets.push(
      totals.cap == null
        ? `Belum ada data capaian yang disetujui sampai ${BULAN[upToMonth - 1]} ${APP_YEAR}.`
        : `Capaian output rata-rata ${pc(totals.cap)} (${predikat(totals.cap)[0]}) sampai ${BULAN[upToMonth - 1]} ${APP_YEAR}; waktu berjalan ${num(elapsedPct)}%.`
    );
    bullets.push(
      `Serapan anggaran ${pc(totals.pu)} (${rp(totals.u)}) dari pagu ${rp(totals.a)}${
        elapsedPct > 0
          ? totals.pu < elapsedPct - 10
            ? ', di bawah laju waktu.'
            : totals.pu > elapsedPct + 10
            ? ', di atas laju waktu.'
            : ', sejalan dengan laju waktu.'
          : '.'
      }`
    );
    if (withCap.length > 1) {
      bullets.push(
        `Capaian tertinggi: ${BN[withCap[0].b]} (${pc(withCap[0].x.cap)}); terendah: ${BN[withCap[withCap.length - 1].b]} (${pc(withCap[withCap.length - 1].x.cap)}).`
      );
    }
    if (elapsedPct > 0) {
      const worst = bidangRows.slice().sort((a, b) => b.p.belum - a.p.belum)[0];
      bullets.push(
        counts.belum
          ? `${counts.belum} isian bulanan belum terlaksana (melewati batas), terbanyak di ${BN[worst.b]} (${worst.p.belum}); ${counts.lambat} terisi terlambat.`
          : 'Tidak ada isian bulanan yang melewati batas waktu.'
      );
    }
    bullets.push(
      menungguTotal
        ? `${menungguTotal} isian menunggu verifikasi atasan, ${verifLate} di antaranya melewati batas.`
        : 'Tidak ada isian yang menunggu verifikasi.'
    );
    if (kendalaCount) bullets.push(`${kendalaCount} isian melaporkan kendala.`);

    const execText =
      `RINGKASAN KINERJA SATPOL PP PROV. SULTENG ${APP_YEAR} (per ${fmtDateID(asOfDate)})\n` +
      bullets.map((x) => `- ${x}`).join('\n');

    const prio = { Dikembalikan: 0, 'Verifikasi terlambat': 1, Kendala: 2 };
    attention.sort((a, b) => prio[a.kind] - prio[b.kind] || b.month - a.month);

    const quarters = [1, 2, 3, 4].map((q) => {
      let filled = 0;
      let approved = 0;
      const expected = activeSubs.length * 3;
      for (const s of activeSubs) {
        for (let m = 3 * q - 2; m <= 3 * q; m++) {
          if (state.realisasi[`${s.id}-${m}`]) filled++;
          if (getVerifStatus(state, `${s.id}-${m}`) === 'disetujui') approved++;
        }
      }
      const st: [string, Tone] =
        asOfDate > dueQuarter(q)
          ? filled === expected && approved === expected
            ? ['Selesai', 'ok']
            : ['Belum terlaksana', 'bad']
          : asOfDate >= new Date(APP_YEAR, 3 * q - 3, 1)
          ? ['Berjalan', 'warn']
          : ['Belum mulai', 'mut'];
      return { q, filled, approved, expected, st };
    });

    let nextDue: { m: number; d: Date } | null = null;
    for (let m = 1; m <= 12; m++) {
      const d = dueMonth(m);
      if (d > asOfDate) {
        nextDue = { m, d };
        break;
      }
    }

    return {
      totals,
      elapsedPct,
      counts,
      dueCount,
      compliancePct,
      menungguTotal,
      verifLate,
      bidangRows,
      overallStatus,
      bullets,
      execText,
      attention,
      quarters,
      nextDue,
    };
  }, [activeBids, activeSubs, BN, D.S, asOfDate, includeAll, state, upToMonth]);

  if (!session) {
    return (
      <LoginView
        theme={theme}
        onToggleTheme={toggleTheme}
        onLoginSuccess={(nextSession) => setSession(nextSession)}
      />
    );
  }

  const activeSub = D.S.find((x) => x.id === selSubId) || activeSubs[0];
  const currentVerifList = activeSubs.flatMap((s) =>
    Array.from({ length: upToMonth }, (_, idx) => {
      const m = idx + 1;
      const id = `${s.id}-${m}`;
      const r = state.realisasi[id];
      return r ? { s, m, id, r } : null;
    }).filter((x): x is NonNullable<typeof x> => x !== null)
  );

  const handleSaveMonthlyInput = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeSub) return;
    const k = inKinerja.trim() === '' ? null : Number(inKinerja);
    const u = inKeuangan.trim() === '' ? null : Number(inKeuangan);
    if (k == null && u == null) {
      setStatusMsg('Isi realisasi kinerja atau keuangan terlebih dahulu.');
      return;
    }
    if ((k != null && k < 0) || (u != null && u < 0)) {
      setStatusMsg('Angka tidak boleh negatif.');
      return;
    }
    const id = `${activeSub.id}-${inMonth}`;
    await handleSave('realisasi', id, {
      sid: activeSub.id,
      bulan: inMonth,
      kinerja: k,
      keuangan: u || 0,
      bukti: inBukti.trim(),
      kendala: inKendala.trim(),
      tindak: inTindak.trim(),
      at: Date.now(),
      at0: state.realisasi[id]?.at0 || state.realisasi[id]?.at || Date.now(),
    });
  };

  return (
    <div className="min-h-screen bg-[var(--bg)] text-[var(--fg)]">
      {/* Header */}
      <header className="bg-[#0d47a1] text-white dark:bg-[#0a2150]">
        <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-4 px-5 py-4">
          <div className="flex min-w-0 items-center gap-3.5">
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

          <div className="flex shrink-0 items-center gap-2">
            <button
              type="button"
              onClick={toggleTheme}
              className="inline-flex items-center gap-1.5 rounded-lg border border-white/25 bg-white/10 px-3 py-2 text-xs font-semibold text-white transition hover:bg-white/20 whitespace-nowrap"
            >
              {theme === 'dark' ? <Sun className="h-3.5 w-3.5" /> : <Moon className="h-3.5 w-3.5" />}
              <span>{theme === 'dark' ? 'Terang' : 'Gelap'}</span>
            </button>
            <button
              type="button"
              onClick={() => void loadData(session)}
              disabled={loading}
              className="inline-flex items-center gap-1.5 rounded-lg border border-white/25 bg-white/10 px-3 py-2 text-xs font-semibold text-white transition hover:bg-white/20 whitespace-nowrap disabled:opacity-50"
            >
              <RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} />
              <span>Muat ulang</span>
            </button>
            <button
              type="button"
              onClick={handleLogout}
              className="inline-flex items-center gap-1.5 rounded-lg bg-white px-3 py-2 text-xs font-semibold text-[#0d47a1] transition hover:bg-blue-50 whitespace-nowrap"
            >
              <LogOut className="h-3.5 w-3.5" />
              <span>Keluar</span>
            </button>
          </div>
        </div>
      </header>

      {/* Sticky Navigation Tabs */}
      <div className="sticky top-0 z-20 border-b border-[var(--line)] bg-[var(--surface)]/95 backdrop-blur">
        <div className="mx-auto flex max-w-7xl items-center justify-between gap-4 px-5">
          <nav className="flex items-center gap-1 overflow-x-auto py-1" aria-label="Menu utama">
            {TABS.map((t) => {
              const active = t.id === tab;
              return (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => setTab(t.id)}
                  aria-current={active ? 'page' : undefined}
                  className={`shrink-0 whitespace-nowrap rounded-lg px-3.5 py-2 text-sm font-semibold transition ${
                    active
                      ? 'bg-[var(--accent)] text-[var(--accent-fg)]'
                      : 'text-[var(--muted)] hover:bg-[var(--surface-soft)] hover:text-[var(--fg)]'
                  }`}
                >
                  {t.label}
                </button>
              );
            })}
          </nav>

          <div className="hidden shrink-0 items-center gap-2 text-xs text-[var(--muted)] lg:flex whitespace-nowrap">
            <span className="font-semibold text-[var(--fg)]">{session.user.nama}</span>
            <span>·</span>
            <span className="capitalize">{session.user.peran}</span>
            {session.user.bidang && (
              <>
                <span>·</span>
                <span>{session.user.bidang}</span>
              </>
            )}
            <span>·</span>
            <span>{session.mode === 'gas' ? 'Google Sheets' : 'Penyimpanan lokal'}</span>
          </div>
        </div>
      </div>

      <main className="mx-auto max-w-7xl space-y-6 px-5 py-6 pb-16">
        {/* Filter Toolbar */}
        <section className="rounded-xl border border-[var(--line)] bg-[var(--surface)] p-4">
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
            <label className="space-y-1 text-xs font-semibold text-[var(--muted)]">
              <span>Bidang</span>
              <select
                value={selectedBidang}
                onChange={(e) => setSelectedBidang(e.target.value)}
                className="w-full rounded-lg border border-[var(--line)] bg-[var(--surface)] px-3 py-2 text-sm font-normal text-[var(--fg)] outline-none focus:border-[var(--accent)]"
              >
                <option value="">Semua bidang</option>
                {Object.keys(BN).map((b) => (
                  <option key={b} value={b}>
                    {BN[b]}
                  </option>
                ))}
              </select>
            </label>

            <label className="space-y-1 text-xs font-semibold text-[var(--muted)]">
              <span>Sampai bulan</span>
              <select
                value={upToMonth}
                onChange={(e) => setUpToMonth(Number(e.target.value))}
                className="w-full rounded-lg border border-[var(--line)] bg-[var(--surface)] px-3 py-2 text-sm font-normal text-[var(--fg)] outline-none focus:border-[var(--accent)]"
              >
                {BULAN.map((b, i) => (
                  <option key={b} value={i + 1}>
                    {b}
                  </option>
                ))}
              </select>
            </label>

            <label className="space-y-1 text-xs font-semibold text-[var(--muted)]">
              <span>Data dihitung</span>
              <select
                value={filterMode}
                onChange={(e) => setFilterMode(e.target.value as 'ok' | 'all')}
                className="w-full rounded-lg border border-[var(--line)] bg-[var(--surface)] px-3 py-2 text-sm font-normal text-[var(--fg)] outline-none focus:border-[var(--accent)]"
              >
                <option value="ok">Hanya yang disetujui</option>
                <option value="all">Semua yang diinput</option>
              </select>
            </label>

            <label className="space-y-1 text-xs font-semibold text-[var(--muted)]">
              <span>Per tanggal</span>
              <input
                type="date"
                value={asOfStr}
                onChange={(e) => setAsOfStr(e.target.value)}
                className="w-full rounded-lg border border-[var(--line)] bg-[var(--surface)] px-3 py-2 text-sm font-normal text-[var(--fg)] outline-none focus:border-[var(--accent)]"
              />
            </label>
          </div>
        </section>

        {statusMsg && (
          <div
            role="status"
            className="rounded-lg border border-[var(--line)] bg-[var(--accent-soft)] px-4 py-2.5 text-sm font-medium text-[var(--fg)]"
          >
            {statusMsg}
          </div>
        )}

        {/* Tab: Ringkasan Pimpinan */}
        {tab === 'pimpinan' && (
          <div className="space-y-6">
            <section className="rounded-xl bg-[#0d47a1] p-6 text-white dark:bg-[#0e2a60]">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <p className="text-xs font-medium text-white/80">
                  Ringkasan eksekutif · per {fmtDateID(asOfDate)}
                </p>
                <span className="text-sm font-semibold text-white">
                  {summaryData.overallStatus[0]}
                </span>
              </div>
              <ul className="mt-4 list-disc space-y-1.5 pl-5 text-sm leading-relaxed text-white/95">
                {summaryData.bullets.map((line, i) => (
                  <li key={i}>{line}</li>
                ))}
              </ul>
              <div className="mt-5 flex flex-wrap items-center gap-3">
                <button
                  type="button"
                  onClick={async () => {
                    try {
                      await navigator.clipboard.writeText(summaryData.execText);
                      setCopyExecMsg('Ringkasan disalin.');
                    } catch {
                      setCopyExecMsg('Gagal menyalin otomatis.');
                    }
                  }}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-white/30 bg-white/10 px-3.5 py-2 text-xs font-semibold text-white transition hover:bg-white/20"
                >
                  <Copy className="h-3.5 w-3.5" />
                  <span>Salin ringkasan</span>
                </button>
                {copyExecMsg && <span className="text-xs text-white/80">{copyExecMsg}</span>}
              </div>
            </section>

            <section className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
              <div className="rounded-xl border border-[var(--line)] bg-[var(--surface)] p-5">
                <div className="text-xs font-semibold text-[var(--muted)]">Capaian output</div>
                <div className="mt-2 font-display text-3xl font-bold tabular-nums">
                  {pc(summaryData.totals.cap)}
                </div>
                <ProgressBar value={summaryData.totals.cap} />
                <div className="mt-2 flex items-center gap-2 text-xs text-[var(--muted)]">
                  <StatusLabel
                    text={predikat(summaryData.totals.cap)[0]}
                    tone={predikat(summaryData.totals.cap)[1]}
                  />
                  <span>·</span>
                  <span>Laju {num(summaryData.elapsedPct)}%</span>
                </div>
              </div>

              <div className="rounded-xl border border-[var(--line)] bg-[var(--surface)] p-5">
                <div className="text-xs font-semibold text-[var(--muted)]">Serapan anggaran</div>
                <div className="mt-2 font-display text-3xl font-bold tabular-nums">
                  {pc(summaryData.totals.pu)}
                </div>
                <ProgressBar value={summaryData.totals.pu} gold />
                <div className="mt-2 text-xs text-[var(--muted)] tabular-nums">
                  {rp(summaryData.totals.u)} dari {rp(summaryData.totals.a)}
                </div>
              </div>

              <div className="rounded-xl border border-[var(--line)] bg-[var(--surface)] p-5">
                <div className="text-xs font-semibold text-[var(--muted)]">Kepatuhan batas waktu</div>
                <div className="mt-2 font-display text-3xl font-bold tabular-nums">
                  {summaryData.compliancePct == null ? '–' : `${summaryData.compliancePct}%`}
                </div>
                <ProgressBar value={summaryData.compliancePct} />
                <div className="mt-2 text-xs text-[var(--muted)] tabular-nums">
                  {summaryData.counts.tepat} tepat waktu dari {summaryData.dueCount} jatuh tempo
                </div>
              </div>

              <div className="rounded-xl border border-[var(--line)] bg-[var(--surface)] p-5">
                <div className="text-xs font-semibold text-[var(--muted)]">Menunggu verifikasi</div>
                <div className="mt-2 font-display text-3xl font-bold tabular-nums">
                  {summaryData.menungguTotal}
                </div>
                <div className="mt-2 text-xs text-[var(--muted)] tabular-nums">
                  {summaryData.verifLate} melewati batas verifikasi
                </div>
              </div>
            </section>

            <section className="space-y-3">
              <h2 className="font-display text-base font-semibold">Posisi per bidang</h2>
              <div className="overflow-x-auto rounded-xl border border-[var(--line)] bg-[var(--surface)]">
                <table className="w-full text-sm tabular-nums">
                  <thead className="bg-[var(--surface-soft)] text-left text-xs text-[var(--muted)]">
                    <tr>
                      <th className="px-4 py-3 font-semibold">Bidang</th>
                      <th className="px-4 py-3 font-semibold">Capaian output</th>
                      <th className="px-4 py-3 font-semibold">Serapan</th>
                      <th className="px-4 py-3 text-right font-semibold">Belum terlaksana</th>
                      <th className="px-4 py-3 font-semibold">Status</th>
                      <th className="px-4 py-3 font-semibold">Catatan</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[var(--line)]">
                    {summaryData.bidangRows.map((r) => (
                      <tr key={r.b} className="hover:bg-[var(--surface-soft)]/50">
                        <td className="px-4 py-3 font-medium">{BN[r.b] || r.b}</td>
                        <td className="px-4 py-3 min-w-[140px]">
                          {pc(r.x.cap)}
                          <ProgressBar value={r.x.cap} />
                        </td>
                        <td className="px-4 py-3 min-w-[140px]">
                          {pc(r.x.pu)}
                          <ProgressBar value={r.x.pu} gold />
                        </td>
                        <td className="px-4 py-3 text-right font-semibold">
                          <span className={r.p.belum ? 'text-[var(--bad)]' : ''}>{r.p.belum}</span>
                        </td>
                        <td className="px-4 py-3">
                          <StatusLabel text={r.status[0]} tone={r.status[1]} />
                        </td>
                        <td className="px-4 py-3 text-xs text-[var(--muted)]">
                          {r.reasons.length ? r.reasons.join('; ') : '–'}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </section>

            <section className="space-y-3">
              <h2 className="font-display text-base font-semibold">Status triwulan</h2>
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
                {summaryData.quarters.map((q) => (
                  <div key={q.q} className="rounded-xl border border-[var(--line)] bg-[var(--surface)] p-4">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-semibold text-[var(--muted)]">
                        Triwulan {TRIWULAN[q.q - 1]}
                      </span>
                      <StatusLabel text={q.st[0]} tone={q.st[1]} />
                    </div>
                    <div className="mt-2 text-sm font-medium tabular-nums">
                      terisi {q.filled}/{q.expected} · disetujui {q.approved}
                    </div>
                    <div className="mt-1 text-xs text-[var(--muted)]">
                      batas {fmtDateID(dueQuarter(q.q))}
                    </div>
                  </div>
                ))}
              </div>
            </section>

            <section className="space-y-3">
              <h2 className="font-display text-base font-semibold">
                Perlu perhatian atau keputusan pimpinan
              </h2>
              {summaryData.attention.length === 0 ? (
                <div className="rounded-xl border border-[var(--line)] bg-[var(--surface)] p-5 text-sm text-[var(--muted)]">
                  Tidak ada butir yang perlu keputusan atau perhatian khusus.
                </div>
              ) : (
                <div className="overflow-x-auto rounded-xl border border-[var(--line)] bg-[var(--surface)]">
                  <table className="w-full text-sm">
                    <thead className="bg-[var(--surface-soft)] text-left text-xs text-[var(--muted)]">
                      <tr>
                        <th className="px-4 py-3 font-semibold">Jenis</th>
                        <th className="px-4 py-3 font-semibold">Sub kegiatan</th>
                        <th className="px-4 py-3 font-semibold">Bulan</th>
                        <th className="px-4 py-3 font-semibold">Keterangan</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[var(--line)]">
                      {summaryData.attention.slice(0, 8).map((a, i) => (
                        <tr key={i}>
                          <td className="px-4 py-3 whitespace-nowrap">
                            <StatusLabel
                              text={a.kind}
                              tone={
                                a.kind === 'Dikembalikan'
                                  ? 'bad'
                                  : a.kind === 'Verifikasi terlambat'
                                  ? 'warn'
                                  : 'mut'
                              }
                            />
                          </td>
                          <td className="px-4 py-3">
                            <div className="font-medium">{a.sub.n}</div>
                            <div className="text-xs text-[var(--muted)]">{BN[a.sub.b] || a.sub.b}</div>
                          </td>
                          <td className="px-4 py-3 whitespace-nowrap">{BULAN[a.month - 1]}</td>
                          <td className="px-4 py-3 text-sm">{a.detail}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </section>
          </div>
        )}

        {/* Tab: Penilaian Kinerja */}
        {tab === 'ringkas' && (
          <div className="space-y-6">
            <section className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
              <div className="rounded-xl border border-[var(--line)] bg-[var(--surface)] p-5">
                <div className="text-xs font-semibold text-[var(--muted)]">Rata-rata capaian output</div>
                <div className="mt-2 font-display text-3xl font-bold tabular-nums">
                  {pc(summaryData.totals.cap)}
                </div>
                <ProgressBar value={summaryData.totals.cap} />
                <div className="mt-2">
                  <StatusLabel
                    text={predikat(summaryData.totals.cap)[0]}
                    tone={predikat(summaryData.totals.cap)[1]}
                  />
                </div>
              </div>

              <div className="rounded-xl border border-[var(--line)] bg-[var(--surface)] p-5">
                <div className="text-xs font-semibold text-[var(--muted)]">Realisasi keuangan</div>
                <div className="mt-2 font-display text-3xl font-bold tabular-nums">
                  {pc(summaryData.totals.pu)}
                </div>
                <ProgressBar value={summaryData.totals.pu} gold />
                <div className="mt-2 text-xs text-[var(--muted)] tabular-nums">
                  {rp(summaryData.totals.u)}
                </div>
              </div>

              <div className="rounded-xl border border-[var(--line)] bg-[var(--surface)] p-5">
                <div className="text-xs font-semibold text-[var(--muted)]">Belum terlaksana</div>
                <div className="mt-2 font-display text-3xl font-bold tabular-nums">
                  {countLate(state, activeSubs, asOfDate)}
                </div>
                <div className="mt-2 flex items-center gap-2 text-xs text-[var(--muted)]">
                  <span>melewati batas waktu</span>
                  <button
                    type="button"
                    onClick={() => setTab('waktu')}
                    className="font-semibold text-[var(--accent)] hover:underline"
                  >
                    Lihat rincian
                  </button>
                </div>
              </div>

              <div className="rounded-xl border border-[var(--line)] bg-[var(--surface)] p-5">
                <div className="text-xs font-semibold text-[var(--muted)]">Pagu RKA {APP_YEAR}</div>
                <div className="mt-2 font-display text-2xl font-bold tabular-nums break-words">
                  {rp(summaryData.totals.a)}
                </div>
                <div className="mt-2 text-xs text-[var(--muted)] tabular-nums">
                  {activeSubs.length} sub kegiatan · {summaryData.totals.n} sudah terisi
                </div>
              </div>
            </section>

            <section className="space-y-3">
              <h2 className="font-display text-base font-semibold">Penilaian per bidang</h2>
              <div className="overflow-x-auto rounded-xl border border-[var(--line)] bg-[var(--surface)]">
                <table className="w-full text-sm tabular-nums">
                  <thead className="bg-[var(--surface-soft)] text-left text-xs text-[var(--muted)]">
                    <tr>
                      <th className="px-4 py-3 font-semibold">Bidang</th>
                      <th className="px-4 py-3 font-semibold">Capaian output</th>
                      <th className="px-4 py-3 font-semibold">Predikat</th>
                      <th className="px-4 py-3 text-right font-semibold">Pagu</th>
                      <th className="px-4 py-3 text-right font-semibold">Realisasi</th>
                      <th className="px-4 py-3 font-semibold">Keuangan</th>
                      <th className="px-4 py-3 text-right font-semibold">Terisi</th>
                      <th className="px-4 py-3 text-right font-semibold">SAKIP</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[var(--line)]">
                    {summaryData.bidangRows.map((r) => {
                      const sk = calcSakip(state, r.b);
                      const [predText, predTone] = predikat(r.x.cap);
                      return (
                        <tr key={r.b} className="hover:bg-[var(--surface-soft)]/50">
                          <td className="px-4 py-3 font-medium">{BN[r.b] || r.b}</td>
                          <td className="px-4 py-3 min-w-[120px]">
                            {pc(r.x.cap)}
                            <ProgressBar value={r.x.cap} />
                          </td>
                          <td className="px-4 py-3">
                            <StatusLabel text={predText} tone={predTone} />
                          </td>
                          <td className="px-4 py-3 text-right whitespace-nowrap">{rp(r.x.a)}</td>
                          <td className="px-4 py-3 text-right whitespace-nowrap">{rp(r.x.u)}</td>
                          <td className="px-4 py-3 min-w-[120px]">
                            {pc(r.x.pu)}
                            <ProgressBar value={r.x.pu} gold />
                          </td>
                          <td className="px-4 py-3 text-right whitespace-nowrap">
                            {r.x.n} / {r.subs.length}
                          </td>
                          <td className="px-4 py-3 text-right whitespace-nowrap">
                            {sk == null ? '–' : `${num(sk)} (${sakipGrade(sk)})`}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
              <p className="text-xs text-[var(--muted)]">
                Capaian dibandingkan dengan target setahun. Rata-rata membatasi tiap sub kegiatan maksimal 100%; yang belum terisi dihitung 0.
              </p>
            </section>

            <section className="space-y-3">
              <h2 className="font-display text-base font-semibold">Rincian sub kegiatan</h2>
              <div className="overflow-x-auto rounded-xl border border-[var(--line)] bg-[var(--surface)]">
                <table className="w-full text-sm tabular-nums">
                  <thead className="bg-[var(--surface-soft)] text-left text-xs text-[var(--muted)]">
                    <tr>
                      <th className="px-4 py-3 font-semibold">Sub kegiatan / output</th>
                      <th className="px-4 py-3 text-right font-semibold">Target</th>
                      <th className="px-4 py-3 text-right font-semibold">Realisasi</th>
                      <th className="px-4 py-3 text-right font-semibold">Capaian</th>
                      <th className="px-4 py-3 text-right font-semibold">Anggaran terpakai</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[var(--line)]">
                    {activeSubs.map((s) => {
                      const c = calcSub(s, state, upToMonth, includeAll);
                      return (
                        <tr key={s.id} className="hover:bg-[var(--surface-soft)]/50">
                          <td className="px-4 py-3">
                            <div className="font-medium">{s.n}</div>
                            <div className="text-xs text-[var(--muted)]">{s.o}</div>
                          </td>
                          <td className="px-4 py-3 text-right whitespace-nowrap">
                            {num(s.t)} {s.u}
                          </td>
                          <td className="px-4 py-3 text-right whitespace-nowrap">{num(c.k)}</td>
                          <td className="px-4 py-3 text-right whitespace-nowrap">{pc(c.cap)}</td>
                          <td className="px-4 py-3 text-right whitespace-nowrap">
                            <div>{rp(c.u)}</div>
                            <div className="text-xs text-[var(--muted)]">{pc(c.pu)}</div>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </section>
          </div>
        )}

        {/* Tab: Input Bulanan */}
        {tab === 'input' && activeSub && (
          <form
            onSubmit={(e) => void handleSaveMonthlyInput(e)}
            className="rounded-xl border border-[var(--line)] bg-[var(--surface)] p-6 space-y-5"
          >
            <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
              <label className="space-y-1 text-xs font-semibold text-[var(--muted)] md:col-span-2">
                <span>Sub kegiatan</span>
                <select
                  value={selSubId}
                  onChange={(e) => setSelSubId(e.target.value)}
                  className="w-full rounded-lg border border-[var(--line)] bg-[var(--surface)] px-3 py-2 text-sm font-normal text-[var(--fg)]"
                >
                  {activeSubs.map((x) => (
                    <option key={x.id} value={x.id}>
                      {x.b} · {x.n}
                      {x.b === 'Binmas' ? ` (${x.u})` : ''}
                    </option>
                  ))}
                </select>
              </label>

              <label className="space-y-1 text-xs font-semibold text-[var(--muted)]">
                <span>Bulan realisasi</span>
                <select
                  value={inMonth}
                  onChange={(e) => setInMonth(Number(e.target.value))}
                  className="w-full rounded-lg border border-[var(--line)] bg-[var(--surface)] px-3 py-2 text-sm font-normal text-[var(--fg)]"
                >
                  {BULAN.map((b, i) => (
                    <option key={b} value={i + 1}>
                      {b}
                    </option>
                  ))}
                </select>
              </label>
            </div>

            <div className="border-y border-[var(--line)] py-4 text-sm space-y-1.5">
              <div className="font-semibold">{activeSub.i}</div>
              <div className="text-xs text-[var(--muted)] tabular-nums">
                Target {num(activeSub.t)} {activeSub.u} · Pagu {rp(activeSub.a)} · {activeSub.pj}
              </div>
              <div className="flex flex-wrap items-center gap-3 pt-1">
                {(() => {
                  const id = `${activeSub.id}-${inMonth}`;
                  const st = getVerifStatus(state, id);
                  const dl = getDeadlineStatus(state, activeSub.id, inMonth, asOfDate);
                  return (
                    <>
                      <StatusLabel text={STATUS_META[st][0]} tone={STATUS_META[st][1]} />
                      {st === 'dikembalikan' && state.verifikasi[id]?.catatan && (
                        <span className="text-xs text-[var(--bad)]">
                          Catatan: {state.verifikasi[id].catatan}
                        </span>
                      )}
                      <span className="text-xs text-[var(--muted)]">
                        · Batas input bulan {BULAN[inMonth - 1]}: {fmtDateID(dueMonth(inMonth))}
                      </span>
                      <DeadlineGlyph
                        glyph={DEADLINE_META[dl][0]}
                        tone={DEADLINE_META[dl][1]}
                        title={DEADLINE_META[dl][2]}
                      />
                      <span className="text-xs text-[var(--muted)]">{DEADLINE_META[dl][2]}</span>
                    </>
                  );
                })()}
              </div>
            </div>

            <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
              <label className="space-y-1 text-xs font-semibold text-[var(--muted)]">
                <span>
                  {activeSub.u === 'Orang/Bulan'
                    ? 'Jumlah orang dibayar bulan ini'
                    : `Tambahan realisasi bulan ini (${activeSub.u})`}
                </span>
                <input
                  type="number"
                  min="0"
                  step="any"
                  value={inKinerja}
                  onChange={(e) => setInKinerja(e.target.value)}
                  disabled={!canEditTab('input')}
                  className="w-full rounded-lg border border-[var(--line)] bg-[var(--surface)] px-3 py-2 text-sm font-normal text-[var(--fg)] tabular-nums"
                />
              </label>

              <label className="space-y-1 text-xs font-semibold text-[var(--muted)]">
                <span>Realisasi keuangan bulan ini (Rp)</span>
                <input
                  type="number"
                  min="0"
                  value={inKeuangan}
                  onChange={(e) => setInKeuangan(e.target.value)}
                  disabled={!canEditTab('input')}
                  className="w-full rounded-lg border border-[var(--line)] bg-[var(--surface)] px-3 py-2 text-sm font-normal text-[var(--fg)] tabular-nums"
                />
              </label>

              <label className="space-y-1 text-xs font-semibold text-[var(--muted)]">
                <span>Tautan bukti dukung</span>
                <input
                  type="url"
                  value={inBukti}
                  onChange={(e) => setInBukti(e.target.value)}
                  placeholder="https://..."
                  disabled={!canEditTab('input')}
                  className="w-full rounded-lg border border-[var(--line)] bg-[var(--surface)] px-3 py-2 text-sm font-normal text-[var(--fg)]"
                />
              </label>
            </div>

            <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
              <label className="space-y-1 text-xs font-semibold text-[var(--muted)]">
                <span>Kendala</span>
                <textarea
                  rows={3}
                  value={inKendala}
                  onChange={(e) => setInKendala(e.target.value)}
                  disabled={!canEditTab('input')}
                  className="w-full rounded-lg border border-[var(--line)] bg-[var(--surface)] px-3 py-2 text-sm font-normal text-[var(--fg)]"
                />
              </label>

              <label className="space-y-1 text-xs font-semibold text-[var(--muted)]">
                <span>Tindak lanjut</span>
                <textarea
                  rows={3}
                  value={inTindak}
                  onChange={(e) => setInTindak(e.target.value)}
                  disabled={!canEditTab('input')}
                  className="w-full rounded-lg border border-[var(--line)] bg-[var(--surface)] px-3 py-2 text-sm font-normal text-[var(--fg)]"
                />
              </label>
            </div>

            <button
              type="submit"
              disabled={!canEditTab('input')}
              className="rounded-lg bg-[var(--accent)] px-5 py-2.5 text-sm font-semibold text-[var(--accent-fg)] transition hover:brightness-110 disabled:opacity-50"
            >
              Simpan dan ajukan
            </button>
          </form>
        )}

        {/* Tab: Upload BKU & LRA */}
        {tab === 'bku' && (
          <BkuLraView
            D={D}
            BN={BN}
            state={state}
            selectedBidang={selectedBidang}
            upToMonth={upToMonth}
            canEdit={canEditTab('bku')}
            onSaveBatch={handleSaveBatch}
          />
        )}

        {/* Tab: Batas Waktu */}
        {tab === 'waktu' && (
          <div className="space-y-6">
            <section className="rounded-xl border border-[var(--line)] bg-[var(--surface)] p-5 text-sm">
              <h2 className="font-display text-base font-semibold">Ketentuan batas waktu</h2>
              <ul className="mt-2 list-disc space-y-1 pl-5 text-[var(--muted)]">
                <li>Input bulanan: paling lambat tanggal {TGL_BATAS.bln} bulan berikutnya.</li>
                <li>Verifikasi atasan: paling lambat tanggal {TGL_BATAS.ver} bulan berikutnya.</li>
                <li>
                  Triwulan: semua bulan dalam triwulan sudah diisi dan disetujui, paling lambat tanggal{' '}
                  {TGL_BATAS.tw} bulan setelah triwulan berakhir.
                </li>
              </ul>
              <p className="mt-2 text-xs text-[var(--muted)]">
                Status dihitung per tanggal <strong className="text-[var(--fg)]">{fmtDateID(asOfDate)}</strong>. Keterlambatan dinilai dari waktu pertama data disimpan.
              </p>
            </section>

            <section className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-5">
              <div className="rounded-xl border border-[var(--line)] bg-[var(--surface)] p-4">
                <div className="text-xs font-semibold text-[var(--muted)]">Belum terlaksana</div>
                <div className={`mt-1 font-display text-2xl font-bold tabular-nums ${summaryData.counts.belum ? 'text-[var(--bad)]' : ''}`}>
                  {summaryData.counts.belum}
                </div>
                <div className="mt-1 text-xs text-[var(--muted)]">melewati batas</div>
              </div>
              <div className="rounded-xl border border-[var(--line)] bg-[var(--surface)] p-4">
                <div className="text-xs font-semibold text-[var(--muted)]">Terisi terlambat</div>
                <div className="mt-1 font-display text-2xl font-bold tabular-nums">
                  {summaryData.counts.lambat}
                </div>
                <div className="mt-1 text-xs text-[var(--muted)]">terisi setelah batas</div>
              </div>
              <div className="rounded-xl border border-[var(--line)] bg-[var(--surface)] p-4">
                <div className="text-xs font-semibold text-[var(--muted)]">Tepat waktu</div>
                <div className="mt-1 font-display text-2xl font-bold text-[var(--ok)] tabular-nums">
                  {summaryData.counts.tepat}
                </div>
                <div className="mt-1 text-xs text-[var(--muted)] tabular-nums">
                  dari {activeSubs.length * 12} isian setahun
                </div>
              </div>
              <div className="rounded-xl border border-[var(--line)] bg-[var(--surface)] p-4">
                <div className="text-xs font-semibold text-[var(--muted)]">Verifikasi terlambat</div>
                <div className={`mt-1 font-display text-2xl font-bold tabular-nums ${summaryData.verifLate ? 'text-[var(--bad)]' : ''}`}>
                  {summaryData.verifLate}
                </div>
                <div className="mt-1 text-xs text-[var(--muted)]">menunggu atasan</div>
              </div>
              <div className="rounded-xl border border-[var(--line)] bg-[var(--surface)] p-4">
                <div className="text-xs font-semibold text-[var(--muted)]">Batas berikutnya</div>
                <div className="mt-1 font-display text-base font-bold leading-snug">
                  {summaryData.nextDue ? fmtDateID(summaryData.nextDue.d) : '–'}
                </div>
                <div className="mt-1 text-xs text-[var(--muted)]">
                  {summaryData.nextDue
                    ? `input bulan ${BULAN[summaryData.nextDue.m - 1]}`
                    : 'semua batas lewat'}
                </div>
              </div>
            </section>

            <section className="space-y-3">
              <h2 className="font-display text-base font-semibold">Matriks bulanan per sub kegiatan</h2>
              <div className="flex flex-wrap items-center gap-4 text-xs text-[var(--muted)]">
                {(['tepat', 'lambat', 'belum', 'jalan', 'akan'] as const).map((k) => (
                  <span key={k} className="inline-flex items-center gap-1.5">
                    <DeadlineGlyph
                      glyph={DEADLINE_META[k][0]}
                      tone={DEADLINE_META[k][1]}
                      title={DEADLINE_META[k][2]}
                    />
                    <span>{DEADLINE_META[k][2]}</span>
                  </span>
                ))}
              </div>
              <div className="overflow-x-auto rounded-xl border border-[var(--line)] bg-[var(--surface)]">
                <table className="w-full text-sm">
                  <thead className="bg-[var(--surface-soft)] text-left text-xs text-[var(--muted)]">
                    <tr>
                      <th className="px-4 py-3 font-semibold">Sub kegiatan</th>
                      {BULAN.map((b) => (
                        <th key={b} className="px-2 py-3 text-center font-semibold">
                          {b.slice(0, 3)}
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[var(--line)]">
                    {activeSubs.map((s) => (
                      <tr key={s.id}>
                        <td className="px-4 py-3">
                          <div className="font-medium">{s.n}</div>
                          <div className="text-xs text-[var(--muted)]">{BN[s.b] || s.b}</div>
                        </td>
                        {BULAN.map((_, i) => {
                          const dl = getDeadlineStatus(state, s.id, i + 1, asOfDate);
                          return (
                            <td key={i} className="px-2 py-3 text-center">
                              <DeadlineGlyph
                                glyph={DEADLINE_META[dl][0]}
                                tone={DEADLINE_META[dl][1]}
                                title={DEADLINE_META[dl][2]}
                              />
                            </td>
                          );
                        })}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </section>
          </div>
        )}

        {/* Tab: Verifikasi */}
        {tab === 'verif' && (
          <section className="space-y-4">
            <p className="text-sm text-[var(--muted)]">
              Hanya peran verifikator atau admin yang dapat menyimpan keputusan verifikasi.
            </p>
            {currentVerifList.length === 0 ? (
              <div className="rounded-xl border border-[var(--line)] bg-[var(--surface)] p-6 text-sm text-[var(--muted)]">
                Belum ada realisasi untuk diverifikasi. Silakan isi melalui menu Input Bulanan.
              </div>
            ) : (
              <div className="overflow-x-auto rounded-xl border border-[var(--line)] bg-[var(--surface)]">
                <table className="w-full text-sm tabular-nums">
                  <thead className="bg-[var(--surface-soft)] text-left text-xs text-[var(--muted)]">
                    <tr>
                      <th className="px-4 py-3 font-semibold">Sub kegiatan</th>
                      <th className="px-4 py-3 font-semibold">Realisasi</th>
                      <th className="px-4 py-3 font-semibold">Kendala & bukti</th>
                      <th className="px-4 py-3 font-semibold">Status</th>
                      <th className="px-4 py-3 font-semibold">Keputusan atasan</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[var(--line)]">
                    {currentVerifList.map(({ s, m, id, r }) => {
                      const st = getVerifStatus(state, id);
                      const note = id in verifNotes ? verifNotes[id] : state.verifikasi[id]?.catatan || '';
                      return (
                        <tr key={id}>
                          <td className="px-4 py-3">
                            <div className="font-medium">{s.n}</div>
                            <div className="text-xs text-[var(--muted)]">
                              {BN[s.b] || s.b} · {BULAN[m - 1]}
                            </div>
                          </td>
                          <td className="px-4 py-3 whitespace-nowrap">
                            <div>
                              {num(r.kinerja)} {s.u}
                            </div>
                            <div className="text-xs text-[var(--muted)]">{rp(r.keuangan || 0)}</div>
                          </td>
                          <td className="px-4 py-3 text-xs">
                            <div>{r.kendala || '–'}</div>
                            <div className="mt-1 text-[var(--muted)]">
                              Bukti:{' '}
                              {/^https:\/\//.test(r.bukti || '') ? (
                                <a
                                  href={r.bukti}
                                  target="_blank"
                                  rel="noopener noreferrer"
                                  className="font-semibold text-[var(--accent)] hover:underline"
                                >
                                  buka tautan
                                </a>
                              ) : (
                                r.bukti || 'tidak ada'
                              )}
                            </div>
                          </td>
                          <td className="px-4 py-3">
                            <StatusLabel text={STATUS_META[st][0]} tone={STATUS_META[st][1]} />
                          </td>
                          <td className="px-4 py-3 space-y-2 min-w-[220px]">
                            <input
                              value={note}
                              onChange={(e) =>
                                setVerifNotes((prev) => ({ ...prev, [id]: e.target.value }))
                              }
                              placeholder="Catatan"
                              disabled={!canEditTab('verif')}
                              className="w-full rounded-lg border border-[var(--line)] bg-[var(--surface)] px-3 py-1.5 text-xs text-[var(--fg)]"
                            />
                            <div className="flex items-center gap-2">
                              <button
                                type="button"
                                disabled={!canEditTab('verif')}
                                onClick={() =>
                                  void handleSave('verifikasi', id, {
                                    status: 'disetujui',
                                    catatan: note.trim(),
                                    stamp: r.at,
                                  })
                                }
                                className="rounded-lg bg-[var(--ok-bg)] px-3 py-1.5 text-xs font-semibold text-[var(--ok)] disabled:opacity-50"
                              >
                                Setujui
                              </button>
                              <button
                                type="button"
                                disabled={!canEditTab('verif')}
                                onClick={() => {
                                  if (!note.trim()) {
                                    setStatusMsg('Tulis catatan sebelum mengembalikan.');
                                    return;
                                  }
                                  void handleSave('verifikasi', id, {
                                    status: 'dikembalikan',
                                    catatan: note.trim(),
                                    stamp: r.at,
                                  });
                                }}
                                className="rounded-lg bg-[var(--bad-bg)] px-3 py-1.5 text-xs font-semibold text-[var(--bad)] disabled:opacity-50"
                              >
                                Kembalikan
                              </button>
                            </div>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </section>
        )}

        {/* Tab: SAKIP */}
        {tab === 'sakip' && (
          <div className="space-y-6">
            <p className="text-sm text-[var(--muted)]">
              Evaluasi internal per bidang (bobot 30/30/15/25 sesuai format Sekretariat). Nilai 0–100 tiap komponen. Ini bukan nilai resmi Kementerian PANRB.
            </p>
            {activeBids.map((b) => {
              const total = calcSakip(state, b);
              return (
                <section key={b} className="space-y-3">
                  <div className="flex flex-wrap items-baseline gap-2">
                    <h2 className="font-display text-base font-semibold">{BN[b] || b}</h2>
                    <span className="text-sm text-[var(--muted)] tabular-nums">
                      · {total == null ? 'belum dinilai' : `${num(total)} (${sakipGrade(total)})`}
                    </span>
                  </div>
                  <div className="overflow-x-auto rounded-xl border border-[var(--line)] bg-[var(--surface)]">
                    <table className="w-full text-sm tabular-nums">
                      <thead className="bg-[var(--surface-soft)] text-left text-xs text-[var(--muted)]">
                        <tr>
                          <th className="px-4 py-3 font-semibold">Komponen</th>
                          <th className="px-4 py-3 font-semibold">Bobot</th>
                          <th className="px-4 py-3 font-semibold">Nilai</th>
                          <th className="px-4 py-3 font-semibold">Bukti dukung / catatan</th>
                          <th className="px-4 py-3 font-semibold">Aksi</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-[var(--line)]">
                        {SAKIP_KOMPONEN.map(([kode, label, bobot]) => {
                          const id = `${bidKey(b)}-${kode}`;
                          const existing = state.sakip[id];
                          const draft = sakipDrafts[id] || {
                            nilai: existing?.nilai == null ? '' : String(existing.nilai),
                            bukti: existing?.bukti || '',
                          };
                          return (
                            <tr key={id}>
                              <td className="px-4 py-3">{label}</td>
                              <td className="px-4 py-3 whitespace-nowrap">{bobot}%</td>
                              <td className="px-4 py-3">
                                <input
                                  type="number"
                                  min={0}
                                  max={100}
                                  disabled={!canEditTab('sakip')}
                                  value={draft.nilai}
                                  onChange={(e) =>
                                    setSakipDrafts((prev) => ({
                                      ...prev,
                                      [id]: { ...draft, nilai: e.target.value },
                                    }))
                                  }
                                  className="w-24 rounded-lg border border-[var(--line)] bg-[var(--surface)] px-3 py-1.5 text-sm text-[var(--fg)]"
                                />
                              </td>
                              <td className="px-4 py-3 min-w-[220px]">
                                <input
                                  disabled={!canEditTab('sakip')}
                                  value={draft.bukti}
                                  onChange={(e) =>
                                    setSakipDrafts((prev) => ({
                                      ...prev,
                                      [id]: { ...draft, bukti: e.target.value },
                                    }))
                                  }
                                  className="w-full rounded-lg border border-[var(--line)] bg-[var(--surface)] px-3 py-1.5 text-sm text-[var(--fg)]"
                                />
                              </td>
                              <td className="px-4 py-3">
                                <button
                                  type="button"
                                  disabled={!canEditTab('sakip')}
                                  onClick={() => {
                                    const v = draft.nilai.trim() === '' ? null : Number(draft.nilai);
                                    if (v == null || v < 0 || v > 100) {
                                      setStatusMsg('Nilai harus 0 sampai 100.');
                                      return;
                                    }
                                    void handleSave('sakip', id, { nilai: v, bukti: draft.bukti.trim() });
                                  }}
                                  className="rounded-lg border border-[var(--line)] bg-[var(--surface)] px-3 py-1.5 text-xs font-semibold hover:border-[var(--accent)] hover:text-[var(--accent)] disabled:opacity-50"
                                >
                                  Simpan
                                </button>
                              </td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>
                </section>
              );
            })}
          </div>
        )}

        {/* Tab: LKJIP */}
        {tab === 'lkjip' && (
          <LkjipView
            D={D}
            BN={BN}
            state={state}
            bids={activeBids}
            upToMonth={upToMonth}
            includeAll={includeAll}
            canEdit={canEditTab('lkjip')}
            onSave={handleSave}
          />
        )}
      </main>
    </div>
  );
}
