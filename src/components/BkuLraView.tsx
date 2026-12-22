import React, { useMemo, useState } from 'react';
import { Upload } from 'lucide-react';
import { APP_YEAR, BULAN } from '../data/defaults';
import type {
  AppStateData,
  BkuParsedItem,
  DataCollection,
  LraParsedRow,
  MasterData,
} from '../types/sikap';
import { pc, rp } from '../utils/calculations';
import {
  detectBkuColumns,
  detectLraColumns,
  extractBkuItems,
  extractLraRows,
  makeRuleId,
  normalizeText,
  readSpreadsheetOrPdf,
} from '../utils/parsers';
import { StatusLabel } from './StatusText';

interface BkuLraViewProps {
  D: MasterData;
  BN: Record<string, string>;
  state: AppStateData;
  selectedBidang: string;
  upToMonth: number;
  canEdit: boolean;
  onSaveBatch: (
    daftar: Array<[DataCollection, string, Record<string, unknown>]>,
    bulanBKU: number[] | null,
    successMsg: string
  ) => Promise<void>;
}

const BKU_MAP_FIELDS: Array<[string, string]> = [
  ['tgl', 'Tanggal'],
  ['uraian', 'Uraian'],
  ['bukti', 'No. bukti'],
  ['kode', 'Kode/rekening'],
  ['keluar', 'Pengeluaran'],
  ['jumlah', 'Jumlah (bila tak ada Pengeluaran)'],
];

export function BkuLraView({
  D,
  BN,
  state,
  selectedBidang,
  upToMonth,
  canEdit,
  onSaveBatch,
}: BkuLraViewProps) {
  // BKU state
  const [bkuName, setBkuName] = useState('');
  const [bkuAoa, setBkuAoa] = useState<unknown[][] | null>(null);
  const [bkuHdr, setBkuHdr] = useState(0);
  const [bkuMap, setBkuMap] = useState<Record<string, number>>({});
  const [bkuItems, setBkuItems] = useState<BkuParsedItem[]>([]);
  const [bkuSkipped, setBkuSkipped] = useState(0);
  const [bkuOther, setBkuOther] = useState(0);
  const [bkuMsg, setBkuMsg] = useState('');

  // LRA state
  const defaultMonth = new Date().getFullYear() === APP_YEAR ? new Date().getMonth() + 1 : 12;
  const [lraBln, setLraBln] = useState(defaultMonth);
  const [lraName, setLraName] = useState('');
  const [lraRows, setLraRows] = useState<LraParsedRow[]>([]);
  const [lraLoaded, setLraLoaded] = useState(false);
  const [lraMsg, setLraMsg] = useState('');

  const handleBkuFile = async (file: File) => {
    setBkuMsg(`Membaca ${file.name}…`);
    try {
      const aoa = await readSpreadsheetOrPdf(file);
      const det = detectBkuColumns(aoa);
      setBkuName(file.name);
      setBkuAoa(aoa);
      if (det.hdr < 0) {
        setBkuHdr(0);
        setBkuMap({});
        setBkuItems([]);
        setBkuSkipped(0);
        setBkuOther(0);
        setBkuMsg('Kolom tanggal/uraian/jumlah tidak dikenali otomatis. Pilih kolom secara manual di bawah.');
      } else {
        setBkuHdr(det.hdr);
        setBkuMap(det.map);
        const res = extractBkuItems(aoa, det.hdr, det.map, D.S, state.bkurule);
        setBkuItems(res.items);
        setBkuSkipped(res.skipped);
        setBkuOther(res.other);
        setBkuMsg('');
      }
    } catch (err) {
      setBkuMsg(`Berkas tidak dapat dibaca (${err instanceof Error ? err.message : 'galat'}).`);
    }
  };

  const rebuildBku = (aoa: unknown[][], hdr: number, map: Record<string, number>) => {
    const res = extractBkuItems(aoa, hdr, map, D.S, state.bkurule);
    setBkuItems(res.items);
    setBkuSkipped(res.skipped);
    setBkuOther(res.other);
  };

  const handleBkuApply = async () => {
    const agg: Record<string, number> = {};
    const counts: Record<string, number> = {};
    for (const it of bkuItems) {
      if (!it.sid) continue;
      const k = `${it.sid}-${it.m}`;
      agg[k] = (agg[k] || 0) + it.amt;
      counts[k] = (counts[k] || 0) + 1;
    }
    const ms = [...new Set(bkuItems.map((i) => i.m))];
    const at = Date.now();
    const w: Array<[DataCollection, string, Record<string, unknown>]> = [];
    for (const [k, v] of Object.entries(agg)) {
      w.push(['bku', k, { keuangan: Math.round(v), sumber: bkuName, at, n: counts[k] }]);
    }
    for (const it of bkuItems) {
      if (it.how === 'manual' && it.sid) {
        const key = normalizeText(it.ur);
        if (key.length >= 6) {
          w.push(['bkurule', makeRuleId(key), { k: key, sid: it.sid }]);
        }
      }
    }
    setBkuMsg('Menyimpan…');
    try {
      await onSaveBatch(w, ms, 'BKU tersimpan.');
      setBkuMsg('');
    } catch (err) {
      setBkuMsg(`Gagal menyimpan: ${err instanceof Error ? err.message : 'galat'}`);
    }
  };

  const handleLraFile = async (file: File) => {
    setLraMsg(`Membaca ${file.name}…`);
    try {
      const aoa = await readSpreadsheetOrPdf(file);
      const det = detectLraColumns(aoa);
      setLraName(file.name);
      setLraLoaded(true);
      if (det.hdr < 0) {
        setLraRows([]);
        setLraMsg('Kolom Realisasi tidak dikenali. Pastikan judul kolom memuat kata "Realisasi".');
      } else {
        setLraRows(extractLraRows(aoa, det.hdr, det.map, D.S));
        setLraMsg('');
      }
    } catch (err) {
      setLraMsg(`Berkas tidak dapat dibaca (${err instanceof Error ? err.message : 'galat'}).`);
    }
  };

  const handleLraApply = async () => {
    const at = Date.now();
    setLraMsg('Menyimpan…');
    try {
      await onSaveBatch(
        lraRows.map((r) => [
          'lra',
          r.sid,
          { real: Math.round(r.real), pagu: Math.round(r.pagu || 0), bln: lraBln, sumber: lraName, at },
        ]),
        null,
        'LRA SIPD tersimpan.'
      );
      setLraMsg('');
    } catch (err) {
      setLraMsg(`Gagal menyimpan: ${err instanceof Error ? err.message : 'galat'}`);
    }
  };

  const filteredSubs = useMemo(
    () => D.S.filter((s) => !selectedBidang || s.b === selectedBidang),
    [D.S, selectedBidang]
  );

  const lraReconcile = useMemo(() => {
    let gap = 0;
    const rows = filteredSubs
      .map((s) => {
        const l = state.lra[s.id];
        if (!l) return null;
        let u = 0;
        for (let i = 1; i <= l.bln; i++) {
          const bk = state.bku[`${s.id}-${i}`];
          if (bk) u += +bk.keuangan || 0;
        }
        const diff = u - l.real;
        if (diff > 0) gap += diff;
        return { s, l, u, diff };
      })
      .filter((x): x is NonNullable<typeof x> => x !== null);
    return { rows, gap };
  }, [filteredSubs, state.bku, state.lra]);

  const bkuSummary = useMemo(() => {
    let missingCount = 0;
    const rows = filteredSubs
      .map((s) => {
        let u = 0;
        const ms: string[] = [];
        for (let i = 1; i <= upToMonth; i++) {
          const bk = state.bku[`${s.id}-${i}`];
          if (bk) {
            u += +bk.keuangan || 0;
            const r = state.realisasi[`${s.id}-${i}`];
            if (!r || r.kinerja == null) ms.push(BULAN[i - 1].slice(0, 3));
          }
        }
        if (ms.length) missingCount++;
        if (!s.a && !u && !ms.length) return null;
        return { s, u, ms };
      })
      .filter((x): x is NonNullable<typeof x> => x !== null);
    return { rows, missingCount };
  }, [filteredSubs, state.bku, state.realisasi, upToMonth]);

  const mappedItems = bkuItems.filter((i) => i.sid);
  const totalBku = bkuItems.reduce((sum, i) => sum + i.amt, 0);
  const totalMapped = mappedItems.reduce((sum, i) => sum + i.amt, 0);

  return (
    <div className="space-y-6">
      {/* LRA SIPD */}
      <section className="rounded-xl border border-[var(--line)] bg-[var(--surface)] p-5">
        <h3 className="font-display text-base font-semibold">Upload LRA SIPD (pembanding SP2D)</h3>
        <p className="mt-1.5 text-sm text-[var(--muted)]">
          LRA SIPD adalah angka resmi berbasis SP2D. Aplikasi membandingkannya dengan BKU untuk melihat selisih uang yang sudah tercatat di BKU namun belum menjadi SP2D.
        </p>

        <div className="mt-4 flex flex-wrap items-end gap-3">
          <label className="space-y-1 text-xs font-semibold text-[var(--muted)]">
            <span>Realisasi sampai bulan</span>
            <select
              value={lraBln}
              onChange={(e) => setLraBln(Number(e.target.value))}
              className="rounded-lg border border-[var(--line)] bg-[var(--surface)] px-3 py-2 text-sm font-normal text-[var(--fg)]"
            >
              {BULAN.map((b, i) => (
                <option key={b} value={i + 1}>
                  {b}
                </option>
              ))}
            </select>
          </label>

          <label className="inline-flex cursor-pointer items-center gap-2 rounded-lg border border-[var(--line)] bg-[var(--surface-soft)] px-4 py-2 text-sm font-semibold text-[var(--fg)] hover:border-[var(--accent)]">
            <Upload className="h-4 w-4" />
            <span>Pilih berkas LRA</span>
            <input
              type="file"
              accept=".xlsx,.xls,.csv,.pdf"
              disabled={!canEdit}
              className="sr-only"
              onChange={(e) => {
                const file = e.target.files?.[0];
                if (file) void handleLraFile(file);
              }}
            />
          </label>

          {lraMsg && <span className="text-sm text-[var(--muted)]">{lraMsg}</span>}
        </div>

        {lraLoaded && (
          <div className="mt-4 space-y-3 border-t border-[var(--line)] pt-4">
            <p className="text-sm text-[var(--muted)]">
              Berkas <strong className="text-[var(--fg)]">{lraName}</strong>: {lraRows.length} dari{' '}
              {D.S.filter((s) => s.a > 0).length} sub kegiatan berpagu terbaca dan cocok.
            </p>
            {lraRows.length > 0 && (
              <>
                <div className="overflow-x-auto rounded-lg border border-[var(--line)]">
                  <table className="w-full text-sm tabular-nums">
                    <thead className="bg-[var(--surface-soft)] text-left text-xs text-[var(--muted)]">
                      <tr>
                        <th className="px-4 py-2.5 font-semibold">Sub kegiatan</th>
                        <th className="px-4 py-2.5 text-right font-semibold">Anggaran (LRA)</th>
                        <th className="px-4 py-2.5 text-right font-semibold">Realisasi (LRA)</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[var(--line)]">
                      {lraRows.slice(0, 60).map((r) => (
                        <tr key={r.sid}>
                          <td className="px-4 py-2.5">
                            {D.S.find((s) => s.id === r.sid)?.n || r.ur}
                          </td>
                          <td className="px-4 py-2.5 text-right">{rp(r.pagu || 0)}</td>
                          <td className="px-4 py-2.5 text-right">{rp(r.real)}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
                <button
                  type="button"
                  disabled={!canEdit}
                  onClick={() => void handleLraApply()}
                  className="rounded-lg bg-[var(--accent)] px-4 py-2 text-sm font-semibold text-[var(--accent-fg)] disabled:opacity-50"
                >
                  Simpan LRA SIPD
                </button>
              </>
            )}
          </div>
        )}
      </section>

      {lraReconcile.rows.length > 0 && (
        <section className="rounded-xl border border-[var(--line)] bg-[var(--surface)] p-5">
          <h3 className="font-display text-base font-semibold">Rekonsiliasi BKU dengan LRA SIPD</h3>
          <p className="mt-1 text-sm text-[var(--muted)]">
            Total uang tercatat di BKU yang belum SP2D:{' '}
            <strong className="font-mono text-[var(--fg)] tabular-nums">{rp(lraReconcile.gap)}</strong>
          </p>
          <div className="mt-4 overflow-x-auto rounded-lg border border-[var(--line)]">
            <table className="w-full text-sm tabular-nums">
              <thead className="bg-[var(--surface-soft)] text-left text-xs text-[var(--muted)]">
                <tr>
                  <th className="px-4 py-2.5 font-semibold">Bidang</th>
                  <th className="px-4 py-2.5 font-semibold">Sub kegiatan</th>
                  <th className="px-4 py-2.5 font-semibold">Periode</th>
                  <th className="px-4 py-2.5 text-right font-semibold">BKU</th>
                  <th className="px-4 py-2.5 text-right font-semibold">LRA SIPD</th>
                  <th className="px-4 py-2.5 text-right font-semibold">Selisih</th>
                  <th className="px-4 py-2.5 font-semibold">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--line)]">
                {lraReconcile.rows.map(({ s, l, u, diff }) => (
                  <tr key={s.id}>
                    <td className="px-4 py-2.5 whitespace-nowrap">{(BN[s.b] || s.b).split(' ')[0]}</td>
                    <td className="px-4 py-2.5">{s.n}</td>
                    <td className="px-4 py-2.5 whitespace-nowrap">s.d. {BULAN[l.bln - 1].slice(0, 3)}</td>
                    <td className="px-4 py-2.5 text-right">{rp(u)}</td>
                    <td className="px-4 py-2.5 text-right">{rp(l.real)}</td>
                    <td className="px-4 py-2.5 text-right">{rp(diff)}</td>
                    <td className="px-4 py-2.5">
                      {diff > 0 ? (
                        <StatusLabel text="Belum SP2D" tone="warn" />
                      ) : diff < 0 ? (
                        <StatusLabel text="LRA > BKU" tone="bad" />
                      ) : (
                        <StatusLabel text="Sesuai" tone="ok" />
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      )}

      {/* BKU Upload */}
      <section className="rounded-xl border border-[var(--line)] bg-[var(--surface)] p-5">
        <h3 className="font-display text-base font-semibold">Upload Buku Kas Umum (BKU)</h3>
        <p className="mt-1.5 text-sm text-[var(--muted)]">
          Unggah BKU {APP_YEAR} dalam format Excel (.xlsx, .xls, .csv) atau PDF untuk mengisi realisasi keuangan otomatis per sub kegiatan dan bulan.
          Realisasi fisik tetap diisi di menu Input Bulanan.
        </p>

        <div className="mt-4 flex flex-wrap items-center gap-3">
          <label className="inline-flex cursor-pointer items-center gap-2 rounded-lg border border-[var(--line)] bg-[var(--surface-soft)] px-4 py-2 text-sm font-semibold text-[var(--fg)] hover:border-[var(--accent)]">
            <Upload className="h-4 w-4" />
            <span>Pilih berkas BKU</span>
            <input
              type="file"
              accept=".xlsx,.xls,.csv,.pdf"
              disabled={!canEdit}
              className="sr-only"
              onChange={(e) => {
                const file = e.target.files?.[0];
                if (file) void handleBkuFile(file);
              }}
            />
          </label>
          {bkuMsg && <span className="text-sm text-[var(--muted)]">{bkuMsg}</span>}
        </div>

        {bkuAoa && (
          <div className="mt-5 space-y-5 border-t border-[var(--line)] pt-5">
            <div>
              <h4 className="text-sm font-semibold">Pemetaan kolom · {bkuName}</h4>
              <div className="mt-3 grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
                {BKU_MAP_FIELDS.map(([key, label]) => (
                  <label key={key} className="space-y-1 text-xs font-semibold text-[var(--muted)]">
                    <span>{label}</span>
                    <select
                      value={bkuMap[key] ?? ''}
                      onChange={(e) => {
                        const next = { ...bkuMap };
                        if (e.target.value === '') delete next[key];
                        else next[key] = Number(e.target.value);
                        setBkuMap(next);
                        rebuildBku(bkuAoa, bkuHdr, next);
                      }}
                      className="w-full rounded-lg border border-[var(--line)] bg-[var(--surface)] px-3 py-2 text-sm font-normal text-[var(--fg)]"
                    >
                      <option value="">— tidak ada —</option>
                      {(bkuAoa[bkuHdr] || []).map((cell, i) => (
                        <option key={i} value={i}>
                          {i + 1}. {String(cell || '(kosong)').slice(0, 28)}
                        </option>
                      ))}
                    </select>
                  </label>
                ))}
                <label className="space-y-1 text-xs font-semibold text-[var(--muted)]">
                  <span>Baris judul kolom</span>
                  <input
                    type="number"
                    min={1}
                    value={bkuHdr + 1}
                    onChange={(e) => {
                      const hdr = Math.max(0, (Number(e.target.value) || 1) - 1);
                      setBkuHdr(hdr);
                      const det = detectBkuColumns(bkuAoa.slice(hdr));
                      const map = det.hdr === 0 ? det.map : bkuMap;
                      setBkuMap(map);
                      rebuildBku(bkuAoa, hdr, map);
                    }}
                    className="w-28 rounded-lg border border-[var(--line)] bg-[var(--surface)] px-3 py-2 text-sm font-normal text-[var(--fg)] tabular-nums"
                  />
                </label>
              </div>
            </div>

            <div className="space-y-3">
              <p className="text-sm text-[var(--muted)] tabular-nums">
                {bkuItems.length} baris pengeluaran tahun {APP_YEAR} terbaca ({rp(totalBku)}). Terpetakan:{' '}
                <strong className="text-[var(--fg)]">{mappedItems.length}</strong> ({rp(totalMapped)}). Belum terpetakan:{' '}
                {bkuItems.length - mappedItems.length}. Dilewati: {bkuSkipped}. Tahun lain: {bkuOther}.
              </p>

              {bkuItems.length > 0 && (
                <>
                  <div className="overflow-x-auto rounded-lg border border-[var(--line)]">
                    <table className="w-full text-sm tabular-nums">
                      <thead className="bg-[var(--surface-soft)] text-left text-xs text-[var(--muted)]">
                        <tr>
                          <th className="px-4 py-2.5 font-semibold">Tanggal</th>
                          <th className="px-4 py-2.5 font-semibold">Uraian</th>
                          <th className="px-4 py-2.5 text-right font-semibold">Jumlah</th>
                          <th className="px-4 py-2.5 font-semibold">Sub kegiatan</th>
                          <th className="px-4 py-2.5 font-semibold">Dasar</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-[var(--line)]">
                        {bkuItems.slice(0, 400).map((it, idx) => (
                          <tr key={idx}>
                            <td className="px-4 py-2.5 whitespace-nowrap">
                              {it.tgl.toLocaleDateString('id-ID')}
                            </td>
                            <td className="max-w-xs truncate px-4 py-2.5" title={it.ur}>
                              {it.ur}
                            </td>
                            <td className="px-4 py-2.5 text-right whitespace-nowrap">{rp(it.amt)}</td>
                            <td className="px-4 py-2.5">
                              <select
                                value={it.sid}
                                onChange={(e) => {
                                  const next = bkuItems.slice();
                                  next[idx] = {
                                    ...it,
                                    sid: e.target.value,
                                    how: e.target.value ? 'manual' : '',
                                  };
                                  setBkuItems(next);
                                }}
                                className="max-w-xs rounded border border-[var(--line)] bg-[var(--surface)] px-2 py-1 text-xs text-[var(--fg)]"
                              >
                                <option value="">— belum dipetakan —</option>
                                {D.S.map((s) => (
                                  <option key={s.id} value={s.id}>
                                    {(BN[s.b] || s.b).split(' ')[0]} · {s.n.slice(0, 52)} ({s.id})
                                  </option>
                                ))}
                              </select>
                            </td>
                            <td className="px-4 py-2.5 text-xs text-[var(--muted)]">{it.how || '–'}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                  <div className="flex flex-wrap items-center gap-3">
                    <button
                      type="button"
                      disabled={!canEdit}
                      onClick={() => void handleBkuApply()}
                      className="rounded-lg bg-[var(--accent)] px-4 py-2 text-sm font-semibold text-[var(--accent-fg)] disabled:opacity-50"
                    >
                      Terapkan ke realisasi keuangan
                    </button>
                    <span className="text-xs text-[var(--muted)]">
                      Penugasan manual disimpan sebagai aturan otomatis untuk unggahan berikutnya.
                    </span>
                  </div>
                </>
              )}
            </div>
          </div>
        )}
      </section>

      {/* Summary table */}
      <section className="space-y-3">
        <div>
          <h3 className="font-display text-base font-semibold">
            Realisasi keuangan dari BKU sampai {BULAN[upToMonth - 1]}
          </h3>
          <p className="text-sm text-[var(--muted)]">
            {bkuSummary.missingCount} sub kegiatan memiliki serapan BKU tetapi capaian fisik belum dilaporkan.
          </p>
        </div>

        <div className="overflow-x-auto rounded-xl border border-[var(--line)] bg-[var(--surface)]">
          <table className="w-full text-sm tabular-nums">
            <thead className="bg-[var(--surface-soft)] text-left text-xs text-[var(--muted)]">
              <tr>
                <th className="px-4 py-3 font-semibold">Bidang</th>
                <th className="px-4 py-3 font-semibold">Sub kegiatan</th>
                <th className="px-4 py-3 text-right font-semibold">Pagu</th>
                <th className="px-4 py-3 text-right font-semibold">Realisasi BKU</th>
                <th className="px-4 py-3 text-right font-semibold">%</th>
                <th className="px-4 py-3 font-semibold">Status laporan fisik</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[var(--line)]">
              {bkuSummary.rows.map(({ s, u, ms }) => (
                <tr key={s.id} className="hover:bg-[var(--surface-soft)]/50">
                  <td className="px-4 py-3 whitespace-nowrap">{(BN[s.b] || s.b).split(' ')[0]}</td>
                  <td className="px-4 py-3">{s.n}</td>
                  <td className="px-4 py-3 text-right whitespace-nowrap">{rp(s.a)}</td>
                  <td className="px-4 py-3 text-right whitespace-nowrap">{rp(u)}</td>
                  <td className="px-4 py-3 text-right whitespace-nowrap">
                    {s.a > 0 ? pc((u / s.a) * 100) : '–'}
                  </td>
                  <td className="px-4 py-3">
                    {ms.length > 0 ? (
                      <StatusLabel text={`Fisik belum diisi: ${ms.join(', ')}`} tone="warn" />
                    ) : u > 0 ? (
                      <StatusLabel text="Lengkap" tone="ok" />
                    ) : (
                      <span className="text-[var(--muted)]">–</span>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}
