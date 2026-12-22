import { APP_YEAR, BULAN, NARASI_FIELDS, SAKIP_KOMPONEN, TGL_BATAS } from '../data/defaults';
import type { AppStateData, MasterData, SubKegiatan } from '../types/sikap';

export type Tone = 'ok' | 'warn' | 'bad' | 'mut';
export type VerifStatus = 'kosong' | 'menunggu' | 'disetujui' | 'dikembalikan';
export type DeadlineStatus = 'tepat' | 'lambat' | 'belum' | 'jalan' | 'akan';

export const rp = (n: number) => 'Rp' + Math.round(n || 0).toLocaleString('id-ID');

export const num = (n: number | null | undefined) =>
  n == null ? '–' : (+n).toLocaleString('id-ID', { maximumFractionDigits: 2 });

export const pc = (n: number | null | undefined) => (n == null ? '–' : `${num(n)}%`);

export const bidKey = (b: string) => b.replace(/\s/g, '_');

export function escHtml(v: unknown): string {
  return String(v ?? '').replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
}

export function predikat(p: number | null): [string, Tone] {
  if (p == null) return ['Belum ada data', 'mut'];
  if (p >= 91) return ['Sangat Tinggi', 'ok'];
  if (p >= 76) return ['Tinggi', 'ok'];
  if (p >= 66) return ['Sedang', 'warn'];
  if (p >= 51) return ['Rendah', 'bad'];
  return ['Sangat Rendah', 'bad'];
}

export function sakipGrade(s: number): string {
  if (s > 90) return 'AA';
  if (s > 80) return 'A';
  if (s > 70) return 'BB';
  if (s > 60) return 'B';
  if (s > 50) return 'CC';
  if (s > 30) return 'C';
  return 'D';
}

export const STATUS_META: Record<VerifStatus, [string, Tone]> = {
  kosong: ['Belum diisi', 'mut'],
  menunggu: ['Menunggu verifikasi', 'warn'],
  disetujui: ['Disetujui', 'ok'],
  dikembalikan: ['Dikembalikan', 'bad'],
};

export const DEADLINE_META: Record<DeadlineStatus, [string, Tone, string]> = {
  tepat: ['✓', 'ok', 'Tepat waktu'],
  lambat: ['!', 'warn', 'Terisi, tetapi melewati batas'],
  belum: ['✕', 'bad', 'Belum diisi dan melewati batas'],
  jalan: ['○', 'mut', 'Dalam periode, belum melewati batas'],
  akan: ['·', 'mut', 'Belum masuk periode'],
};

export function getVerifStatus(state: AppStateData, id: string): VerifStatus {
  const r = state.realisasi[id];
  if (!r) return 'kosong';
  const v = state.verifikasi[id];
  return v && v.stamp === r.at ? v.status : 'menunggu';
}

export function fmtDateID(d: Date): string {
  return d.toLocaleDateString('id-ID', { day: 'numeric', month: 'long', year: 'numeric' });
}

export function parseAsOf(dateStr: string): Date {
  return dateStr ? new Date(`${dateStr}T23:59:59`) : new Date();
}

export const dueMonth = (m: number) => new Date(APP_YEAR, m, TGL_BATAS.bln, 23, 59, 59);
export const dueQuarter = (q: number) => new Date(APP_YEAR, q * 3, TGL_BATAS.tw, 23, 59, 59);
export const dueVerif = (m: number) => new Date(APP_YEAR, m, TGL_BATAS.ver, 23, 59, 59);

export function getDeadlineStatus(
  state: AppStateData,
  sid: string,
  m: number,
  asOfDate: Date
): DeadlineStatus {
  const r = state.realisasi[`${sid}-${m}`];
  const d = dueMonth(m);
  if (r) return (r.at0 || r.at) > d.getTime() ? 'lambat' : 'tepat';
  if (asOfDate > d) return 'belum';
  return asOfDate >= new Date(APP_YEAR, m - 1, 1) ? 'jalan' : 'akan';
}

export function countLate(
  state: AppStateData,
  list: SubKegiatan[],
  asOfDate: Date
): number {
  let k = 0;
  for (const s of list) {
    for (let m = 1; m <= 12; m++) {
      if (getDeadlineStatus(state, s.id, m, asOfDate) === 'belum') k++;
    }
  }
  return k;
}

export interface SubCalc {
  k: number | null;
  u: number;
  cap: number | null;
  pu: number;
  notes: string[];
}

export function calcSub(
  s: SubKegiatan,
  state: AppStateData,
  upToMonth: number,
  includeAll: boolean
): SubCalc {
  let k: number | null = null;
  let u = 0;
  const notes: string[] = [];
  for (let i = 1; i <= upToMonth; i++) {
    const id = `${s.id}-${i}`;
    const r = state.realisasi[id];
    const bk = state.bku[id];
    const ok = Boolean(r && (includeAll || getVerifStatus(state, id) === 'disetujui'));
    if (ok && r && r.kinerja != null) {
      k = s.u === 'Orang/Bulan' ? +r.kinerja : (k || 0) + +r.kinerja;
    }
    if (bk) u += +bk.keuangan || 0;
    else if (ok && r) u += +(r.keuangan ?? 0);
    if (ok && r?.kendala) notes.push(`${BULAN[i - 1]}: ${r.kendala}`);
  }
  return {
    k,
    u,
    cap: k == null ? null : (k / s.t) * 100,
    pu: s.a > 0 ? (u / s.a) * 100 : 0,
    notes,
  };
}

export interface AggCalc {
  a: number;
  u: number;
  pu: number;
  cap: number | null;
  n: number;
}

export function aggSubs(
  list: SubKegiatan[],
  state: AppStateData,
  upToMonth: number,
  includeAll: boolean
): AggCalc {
  const c = list.map((s) => calcSub(s, state, upToMonth, includeAll));
  const a = list.reduce((x, s) => x + s.a, 0);
  const u = c.reduce((x, y) => x + y.u, 0);
  const has = c.some((y) => y.cap != null);
  return {
    a,
    u,
    pu: a > 0 ? (u / a) * 100 : 0,
    cap: has && c.length > 0 ? c.reduce((x, y) => x + Math.min(y.cap || 0, 100), 0) / c.length : null,
    n: c.filter((y) => y.cap != null).length,
  };
}

export function calcSakip(state: AppStateData, bidang: string): number | null {
  const d = SAKIP_KOMPONEN.map((k) => state.sakip[`${bidKey(bidang)}-${k[0]}`]);
  if (!d.some(Boolean)) return null;
  return SAKIP_KOMPONEN.reduce((sum, k, i) => sum + ((+(d[i]?.nilai ?? 0)) * k[2]) / 100, 0);
}

export function buildLkjipHtml(params: {
  bids: string[];
  BN: Record<string, string>;
  D: MasterData;
  state: AppStateData;
  upToMonth: number;
  includeAll: boolean;
}): string {
  const { bids, BN, D, state, upToMonth, includeAll } = params;
  const bulanLabel = BULAN[upToMonth - 1];
  const header = `<h2>BAB III AKUNTABILITAS KINERJA</h2>
<p>Satuan Polisi Pamong Praja Provinsi Sulawesi Tengah, Januari s.d. ${bulanLabel} ${APP_YEAR}. ${
    includeAll
      ? 'Memuat semua data bulanan, termasuk yang belum disetujui.'
      : 'Memuat data bulanan yang telah disetujui.'
  }</p>`;

  const sections = bids
    .map((b, idx) => {
      const subs = D.S.filter((s) => s.b === b);
      const x = aggSubs(subs, state, upToMonth, includeAll);
      const nar = state.narasi[bidKey(b)];
      const autoNotes = subs.flatMap((s) =>
        calcSub(s, state, upToMonth, includeAll).notes.map((t) => `${s.n} – ${t}`)
      );

      const indikatorRows = [...D.P, ...D.K]
        .filter((y) => y.b === b)
        .map((y) => {
          const r = state.iku[y.id]?.nilai ?? null;
          const tg = parseFloat(String(y.t).replace(',', '.'));
          const cap = r == null || !tg ? null : (r / tg) * 100;
          return `<tr><td>${escHtml(y.s)}</td><td>${escHtml(y.i)}</td><td>${escHtml(y.t)}</td><td>${num(r)}</td><td>${pc(cap)}</td></tr>`;
        })
        .join('');

      const outputRows = subs
        .map((s) => {
          const c = calcSub(s, state, upToMonth, includeAll);
          return `<tr><td>${escHtml(s.o)}</td><td>${num(s.t)} ${escHtml(s.u)}</td><td>${num(c.k)}</td><td>${pc(c.cap)}</td><td>${rp(s.a)}</td><td>${rp(c.u)}</td><td>${pc(c.pu)}</td></tr>`;
        })
        .join('');

      const narasiHtml = NARASI_FIELDS.map(([key, label]) => {
        const val =
          nar?.[key] ||
          (key === 'kendala' && autoNotes.length ? autoNotes.join('; ') : '[belum diisi]');
        return `<p><b>${label}.</b> ${escHtml(val)}</p>`;
      }).join('');

      return `<h3>${idx + 1}. ${escHtml(BN[b] || b)}</h3>
<p>Rata-rata capaian output ${pc(x.cap)} (${predikat(x.cap)[0]}). Realisasi anggaran ${rp(x.u)} dari pagu ${rp(x.a)} (${pc(x.pu)}).</p>
<table border="1" cellpadding="6" cellspacing="0"><thead><tr><th>Sasaran</th><th>Indikator</th><th>Target</th><th>Realisasi</th><th>Capaian</th></tr></thead><tbody>${indikatorRows}</tbody></table>
<br/>
<table border="1" cellpadding="6" cellspacing="0"><thead><tr><th>Output</th><th>Target</th><th>Realisasi</th><th>Capaian</th><th>Pagu</th><th>Realisasi anggaran</th><th>%</th></tr></thead><tbody>${outputRows}</tbody></table>
${narasiHtml}`;
    })
    .join('');

  return header + sections;
}
