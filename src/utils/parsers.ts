import { APP_YEAR, KODE_SUB_KEGIATAN } from '../data/defaults';
import type { BkuParsedItem, BkuRuleRecord, LraParsedRow, SubKegiatan } from '../types/sikap';

const MONTH_MAP: Record<string, number> = {
  januari: 1, jan: 1, februari: 2, feb: 2, pebruari: 2, maret: 3, mar: 3,
  april: 4, apr: 4, mei: 5, juni: 6, jun: 6, juli: 7, jul: 7,
  agustus: 8, agu: 8, agt: 8, aug: 8, september: 9, sep: 9, sept: 9,
  oktober: 10, okt: 10, oct: 10, november: 11, nov: 11, nop: 11,
  desember: 12, des: 12, dec: 12,
};

const HK: Record<string, RegExp> = {
  tgl: /^(tanggal|tgl|date)/,
  uraian: /(uraian|keterangan|perihal|rincian|deskripsi)/,
  bukti: /(bukti|sp2d|spm|nomor)/,
  kode: /(kode|rekening|rek\.?)/,
  masuk: /(penerimaan|debet|debit|masuk)/,
  keluar: /(pengeluaran|belanja|kredit|keluar|realisasi)/,
  jumlah: /^(jumlah|nilai|nominal|total)/,
};

const HL: Record<string, RegExp> = {
  kode: /kode/,
  uraian: /(uraian|nama|rincian)/,
  pagu: /(anggaran|pagu)/,
  real: /(realisasi|sp2d|s\.?d\.?)/,
};

function makeDate(y: number, m: number, d: number): Date | null {
  if (m < 1 || m > 12 || d < 1 || d > 31) return null;
  return new Date(y, m - 1, d);
}

export function parseDateCell(v: unknown): Date | null {
  if (v == null || v === '') return null;
  if (v instanceof Date) return isNaN(v.getTime()) ? null : new Date(v.getFullYear(), v.getMonth(), v.getDate());
  if (typeof v === 'number') {
    if (v > 30000 && v < 80000) {
      const d = new Date(Math.round((v - 25569) * 864e5));
      return new Date(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate());
    }
    return null;
  }
  const s = String(v).trim().toLowerCase();
  let m = s.match(/^(\d{4})[-/.](\d{1,2})[-/.](\d{1,2})/);
  if (m) return makeDate(+m[1], +m[2], +m[3]);
  m = s.match(/^(\d{1,2})[-/.](\d{1,2})[-/.](\d{2,4})/);
  if (m) return makeDate(+m[3] < 100 ? 2000 + +m[3] : +m[3], +m[2], +m[1]);
  m = s.match(/^(\d{1,2})[\s-]+([a-z]+)\.?[\s-]+(\d{2,4})/);
  if (m && MONTH_MAP[m[2]]) {
    return makeDate(+m[3] < 100 ? 2000 + +m[3] : +m[3], MONTH_MAP[m[2]], +m[1]);
  }
  return null;
}

export function parseNumberCell(v: unknown): number | null {
  if (typeof v === 'number') return isFinite(v) ? v : null;
  if (v == null) return null;
  let s = String(v).trim();
  if (!s) return null;
  let neg = false;
  if (/^\(.*\)$/.test(s)) {
    neg = true;
    s = s.slice(1, -1);
  }
  if (/-$/.test(s)) {
    neg = true;
    s = s.slice(0, -1);
  }
  if (/^-/.test(s)) {
    neg = true;
    s = s.slice(1);
  }
  s = s.replace(/rp\.?/gi, '').replace(/[\s\u00a0]/g, '');
  if (!/^[\d.,]+$/.test(s)) return null;
  const lc = s.lastIndexOf(',');
  const ld = s.lastIndexOf('.');
  if (lc >= 0 && ld >= 0) {
    if (lc > ld) s = s.replace(/\./g, '').replace(',', '.');
    else s = s.replace(/,/g, '');
  } else if (lc >= 0) {
    s = /^\d{1,3}(,\d{3})+$/.test(s) ? s.replace(/,/g, '') : s.replace(',', '.');
  } else if (ld >= 0) {
    if (/^\d{1,3}(\.\d{3})+$/.test(s)) s = s.replace(/\./g, '');
  }
  const n = parseFloat(s);
  return isNaN(n) ? null : neg ? -n : n;
}

export function normalizeText(s: string): string {
  return String(s).toLowerCase().replace(/[0-9]+/g, '#').replace(/[^a-z#]+/g, ' ').trim().slice(0, 70);
}

function tokenize(s: string): Set<string> {
  return new Set(
    String(s)
      .toLowerCase()
      .split(/[^a-z]+/)
      .filter((w) => w.length > 3)
  );
}

export function makeRuleId(k: string): string {
  let h = 5381;
  for (const c of k) h = ((h << 5) + h + c.charCodeAt(0)) | 0;
  return 'r' + (h >>> 0).toString(36);
}

export function detectBkuColumns(aoa: unknown[][]): { hdr: number; map: Record<string, number> } {
  let best = -1;
  let bs = 0;
  let map: Record<string, number> = {};
  for (let r = 0; r < Math.min(aoa.length, 40); r++) {
    const row = aoa[r].map((c) => String(c ?? '').trim().toLowerCase());
    const m: Record<string, number> = {};
    row.forEach((c, i) => {
      if (!c) return;
      for (const k of ['tgl', 'uraian', 'keluar', 'masuk', 'jumlah', 'bukti', 'kode']) {
        if (!(k in m) && HK[k].test(c)) {
          m[k] = i;
          break;
        }
      }
    });
    const sc =
      ('tgl' in m ? 3 : 0) +
      ('uraian' in m ? 2 : 0) +
      ('keluar' in m || 'jumlah' in m ? 3 : 0) +
      ('bukti' in m ? 1 : 0) +
      ('kode' in m ? 0.5 : 0);
    if (sc > bs && 'tgl' in m && ('keluar' in m || 'jumlah' in m || 'uraian' in m)) {
      bs = sc;
      best = r;
      map = m;
    }
  }
  return { hdr: best, map };
}

export function extractBkuItems(
  aoa: unknown[][],
  hdr: number,
  map: Record<string, number>,
  subs: SubKegiatan[],
  rules: Record<string, BkuRuleRecord>
): { items: BkuParsedItem[]; skipped: number; other: number } {
  const items: BkuParsedItem[] = [];
  let skipped = 0;
  let other = 0;
  let last: BkuParsedItem | null = null;
  const ruleList = Object.values(rules);

  for (let r = hdr + 1; r < aoa.length; r++) {
    const row = aoa[r];
    const g = (k: string) => (k in map ? row[map[k]] : null);
    const d = parseDateCell(g('tgl'));
    const ur = String(g('uraian') ?? '').trim();
    let a: number | null = null;
    if ('keluar' in map) a = parseNumberCell(g('keluar'));
    if ((a == null || a === 0) && 'jumlah' in map && !('keluar' in map)) {
      a = parseNumberCell(g('jumlah'));
    }
    if (!d) {
      if (last && ur && (a == null || a === 0)) last.ur += ' ' + ur;
      else if (ur || a) skipped++;
      continue;
    }
    if (!(a && a > 0)) {
      skipped++;
      continue;
    }
    if (/^(jumlah|total|saldo)/i.test(ur)) {
      skipped++;
      continue;
    }
    if (d.getFullYear() !== APP_YEAR) {
      other++;
      continue;
    }
    last = {
      tgl: d,
      m: d.getMonth() + 1,
      ur,
      bukti: String(g('bukti') ?? '').trim(),
      kode: String(g('kode') ?? '').trim(),
      amt: a,
      sid: '',
      how: '',
    };
    matchBkuItem(last, subs, ruleList);
    items.push(last);
  }
  return { items, skipped, other };
}

function matchBkuItem(it: BkuParsedItem, subs: SubKegiatan[], rules: BkuRuleRecord[]) {
  const key = normalizeText(it.ur);
  for (const r of rules) {
    if (r.k && key && (key === r.k || key.includes(r.k)) && subs.some((s) => s.id === r.sid)) {
      it.sid = r.sid;
      it.how = 'aturan';
      return;
    }
  }
  const txt = `${it.ur} ${it.bukti} ${it.kode}`;
  const re = /(?:^|[^\d])(\d\.\d{2}\.\d{4})(?!\d)/g;
  let m: RegExpExecArray | null;
  while ((m = re.exec(txt)) !== null) {
    const l = KODE_SUB_KEGIATAN[m[1]];
    if (l && l.some((sid) => subs.some((s) => s.id === sid))) {
      it.sid = l.find((sid) => subs.some((s) => s.id === sid)) || l[0];
      it.how = l.length > 1 ? `kode (${l.length} baris, cek)` : 'kode';
      return;
    }
  }
  const t = tokenize(it.ur);
  let bs = 0;
  let bsid = '';
  let tie = false;
  if (t.size) {
    for (const s of subs) {
      const n = tokenize(s.n);
      if (!n.size) continue;
      let c = 0;
      n.forEach((w) => {
        if (t.has(w)) c++;
      });
      const sc = c / n.size;
      if (sc > bs) {
        bs = sc;
        bsid = s.id;
        tie = false;
      } else if (sc === bs && sc > 0 && s.n !== subs.find((x) => x.id === bsid)?.n) {
        tie = true;
      }
    }
  }
  if (bs >= 0.6 && !tie) {
    it.sid = bsid;
    const nm = subs.find((x) => x.id === bsid)?.n;
    it.how = subs.filter((x) => x.n === nm).length > 1 ? 'nama ganda (cek)' : 'nama';
  }
}

export function detectLraColumns(aoa: unknown[][]): { hdr: number; map: Record<string, number> } {
  let best = -1;
  let bs = 0;
  let map: Record<string, number> = {};
  for (let r = 0; r < Math.min(aoa.length, 40); r++) {
    const m: Record<string, number> = {};
    aoa[r].forEach((c, i) => {
      const txt = String(c ?? '').trim().toLowerCase();
      if (!txt) return;
      for (const k of ['kode', 'uraian', 'pagu', 'real']) {
        if (!(k in m) && HL[k].test(txt)) {
          m[k] = i;
          break;
        }
      }
    });
    const sc =
      ('kode' in m ? 1 : 0) +
      ('uraian' in m ? 1 : 0) +
      ('pagu' in m ? 2 : 0) +
      ('real' in m ? 3 : 0);
    if ('real' in m && sc > bs) {
      bs = sc;
      best = r;
      map = m;
    }
  }
  return { hdr: best, map };
}

export function extractLraRows(
  aoa: unknown[][],
  hdr: number,
  map: Record<string, number>,
  subs: SubKegiatan[]
): LraParsedRow[] {
  const out: LraParsedRow[] = [];
  const seen: Record<string, boolean> = {};
  for (let r = hdr + 1; r < aoa.length; r++) {
    const row = aoa[r];
    const g = (k: string) => (k in map ? row[map[k]] : '');
    const kd = String(g('kode')).trim();
    const ur = String(g('uraian')).trim();
    const real = parseNumberCell(g('real'));
    const pagu = parseNumberCell(g('pagu'));
    if (real == null) continue;
    let sid = '';
    const mm = kd.match(/(?:^|[^\d])(\d\.\d{2}\.\d{4})\s*$/);
    if (mm && KODE_SUB_KEGIATAN[mm[1]]) {
      sid = KODE_SUB_KEGIATAN[mm[1]].find((id) => subs.some((s) => s.id === id)) || '';
    } else if (!kd || !/^\d/.test(kd)) {
      const match = subs.filter((x) => x.n.toLowerCase() === ur.toLowerCase());
      if (match.length === 1) sid = match[0].id;
    }
    if (!sid || seen[sid]) continue;
    seen[sid] = true;
    out.push({ sid, real, pagu, ur });
  }
  return out;
}

function loadScript(url: string): Promise<void> {
  return new Promise((resolve, reject) => {
    const existing = document.querySelector(`script[src="${url}"]`);
    if (existing) {
      resolve();
      return;
    }
    const s = document.createElement('script');
    s.src = url;
    s.onload = () => resolve();
    s.onerror = () => reject(new Error('Pustaka pembaca belum termuat; periksa koneksi internet.'));
    document.head.appendChild(s);
  });
}

function normAoa(aoa: unknown[][]): unknown[][] {
  const w = Math.max(...aoa.map((r) => r.length), 0);
  return aoa.map((r) => {
    const x = r.slice();
    while (x.length < w) x.push('');
    return x;
  });
}

declare global {
  interface Window {
    XLSX?: {
      read: (data: ArrayBuffer, opts: { type: string; cellDates: boolean }) => {
        SheetNames: string[];
        Sheets: Record<string, unknown>;
      };
      utils: {
        sheet_to_json: (sheet: unknown, opts: { header: number; raw: boolean; defval: string }) => unknown[][];
      };
    };
    pdfjsLib?: {
      GlobalWorkerOptions: { workerSrc: string };
      getDocument: (opts: { data: ArrayBuffer }) => {
        promise: Promise<{
          numPages: number;
          getPage: (n: number) => Promise<{
            getTextContent: () => Promise<{
              items: Array<{ str: string; transform: number[]; width: number }>;
            }>;
          }>;
        }>;
      };
    };
  }
}

export async function readSpreadsheetOrPdf(file: File): Promise<unknown[][]> {
  const buf = await file.arrayBuffer();
  if (/\.pdf$/i.test(file.name)) {
    if (!window.pdfjsLib) {
      await loadScript('https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.min.js');
    }
    const pdfjs = window.pdfjsLib!;
    pdfjs.GlobalWorkerOptions.workerSrc =
      'https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.worker.min.js';
    const doc = await pdfjs.getDocument({ data: buf }).promise;
    const aoa: unknown[][] = [];
    for (let p = 1; p <= doc.numPages; p++) {
      const tc = await (await doc.getPage(p)).getTextContent();
      const lines: Array<{ y: number; c: Array<{ x: number; w: number; s: string }> }> = [];
      for (const t of tc.items) {
        if (!t.str.trim()) continue;
        const y = Math.round(t.transform[5]);
        let l = lines.find((x) => Math.abs(x.y - y) <= 3);
        if (!l) {
          l = { y, c: [] };
          lines.push(l);
        }
        l.c.push({ x: t.transform[4], w: t.width, s: t.str });
      }
      lines.sort((a, b) => b.y - a.y);
      for (const l of lines) {
        l.c.sort((a, b) => a.x - b.x);
        const row: Array<{ x: number; w: number; s: string }> = [];
        let cur: { x: number; w: number; s: string } | null = null;
        for (const c of l.c) {
          if (cur && c.x - (cur.x + cur.w) < 6) {
            cur.s += (c.x - (cur.x + cur.w) > 1.5 ? ' ' : '') + c.s;
            cur.w = c.x + c.w - cur.x;
          } else {
            cur = { ...c };
            row.push(cur);
          }
        }
        aoa.push(row.map((c) => c.s));
      }
    }
    return normAoa(aoa);
  }

  if (!window.XLSX) {
    await loadScript('https://cdnjs.cloudflare.com/ajax/libs/xlsx/0.18.5/xlsx.full.min.js');
  }
  const XLSX = window.XLSX!;
  const wb = XLSX.read(buf, { type: 'array', cellDates: true });
  let pick: unknown[][] | null = null;
  for (const name of wb.SheetNames) {
    const a = XLSX.utils.sheet_to_json(wb.Sheets[name], { header: 1, raw: true, defval: '' });
    if (!pick || a.length > pick.length) pick = a;
  }
  return normAoa(pick || []);
}
