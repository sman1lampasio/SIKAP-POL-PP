import React, { useMemo, useState } from 'react';
import { Copy, Download } from 'lucide-react';
import { APP_YEAR, NARASI_FIELDS } from '../data/defaults';
import type { AppStateData, DataCollection, MasterData, NarasiRecord } from '../types/sikap';
import { bidKey, buildLkjipHtml } from '../utils/calculations';

interface LkjipViewProps {
  D: MasterData;
  BN: Record<string, string>;
  state: AppStateData;
  bids: string[];
  upToMonth: number;
  includeAll: boolean;
  canEdit: boolean;
  onSave: (col: DataCollection, id: string, data: Record<string, unknown>) => Promise<void>;
}

export function LkjipView({
  D,
  BN,
  state,
  bids,
  upToMonth,
  includeAll,
  canEdit,
  onSave,
}: LkjipViewProps) {
  const [ikuDrafts, setIkuDrafts] = useState<Record<string, string>>({});
  const [narasiDrafts, setNarasiDrafts] = useState<Record<string, Partial<NarasiRecord>>>({});
  const [copyMsg, setCopyMsg] = useState('');

  const indicators = useMemo(
    () => [...D.P, ...D.K].filter((x) => bids.includes(x.b)),
    [D.P, D.K, bids]
  );

  const draftHtml = useMemo(
    () => buildLkjipHtml({ bids, BN, D, state, upToMonth, includeAll }),
    [bids, BN, D, state, upToMonth, includeAll]
  );

  const handleCopy = async () => {
    try {
      const temp = document.createElement('div');
      temp.innerHTML = draftHtml;
      await navigator.clipboard.writeText(temp.innerText);
      setCopyMsg('Draf disalin.');
    } catch {
      setCopyMsg('Gagal menyalin otomatis. Gunakan tombol unduh.');
    }
  };

  const handleDownload = () => {
    const blob = new Blob([`<meta charset="utf-8">${draftHtml}`], { type: 'text/html' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `Draf LKJIP Satpol PP ${APP_YEAR}.html`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="space-y-8">
      <section className="space-y-3">
        <h3 className="font-display text-base font-semibold">
          Realisasi indikator program dan kegiatan (setahun)
        </h3>
        <div className="overflow-x-auto rounded-xl border border-[var(--line)] bg-[var(--surface)]">
          <table className="w-full text-sm tabular-nums">
            <thead className="bg-[var(--surface-soft)] text-left text-xs text-[var(--muted)]">
              <tr>
                <th className="px-4 py-3 font-semibold">Indikator</th>
                <th className="px-4 py-3 font-semibold">Target</th>
                <th className="px-4 py-3 font-semibold">Realisasi</th>
                <th className="px-4 py-3 font-semibold">Aksi</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[var(--line)]">
              {indicators.map((ind) => {
                const currentVal =
                  ind.id in ikuDrafts ? ikuDrafts[ind.id] : String(state.iku[ind.id]?.nilai ?? '');
                return (
                  <tr key={ind.id}>
                    <td className="px-4 py-3">
                      <div className="text-xs text-[var(--muted)]">
                        {ind.id[0] === 'p' ? 'Program' : 'Kegiatan'} · {ind.b}
                        {ind.pj ? ` · ${ind.pj}` : ''}
                      </div>
                      <div className="mt-0.5 font-medium">{ind.i}</div>
                    </td>
                    <td className="px-4 py-3 whitespace-nowrap">{ind.t}</td>
                    <td className="px-4 py-3">
                      <input
                        type="number"
                        step="any"
                        disabled={!canEdit}
                        value={currentVal}
                        onChange={(e) => setIkuDrafts((prev) => ({ ...prev, [ind.id]: e.target.value }))}
                        className="w-28 rounded-lg border border-[var(--line)] bg-[var(--surface)] px-3 py-1.5 text-sm text-[var(--fg)]"
                      />
                    </td>
                    <td className="px-4 py-3">
                      <button
                        type="button"
                        disabled={!canEdit}
                        onClick={() =>
                          void onSave('iku', ind.id, {
                            nilai: currentVal.trim() === '' ? null : Number(currentVal),
                          })
                        }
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

      {bids.map((b) => {
        const key = bidKey(b);
        const existing = state.narasi[key] || { capaian: '', kendala: '', solusi: '', efisiensi: '' };
        const draft = narasiDrafts[key] || {};
        return (
          <section
            key={b}
            className="rounded-xl border border-[var(--line)] bg-[var(--surface)] p-5 space-y-4"
          >
            <h3 className="font-display text-base font-semibold">Narasi {BN[b] || b}</h3>
            <div className="space-y-3">
              {NARASI_FIELDS.map(([field, label]) => (
                <label key={field} className="block space-y-1 text-xs font-semibold text-[var(--muted)]">
                  <span>{label}</span>
                  <textarea
                    rows={3}
                    disabled={!canEdit}
                    value={field in draft ? draft[field] ?? '' : existing[field] || ''}
                    onChange={(e) =>
                      setNarasiDrafts((prev) => ({
                        ...prev,
                        [key]: { ...prev[key], [field]: e.target.value },
                      }))
                    }
                    className="w-full rounded-lg border border-[var(--line)] bg-[var(--surface)] px-3 py-2 text-sm font-normal text-[var(--fg)] outline-none focus:border-[var(--accent)]"
                  />
                </label>
              ))}
            </div>
            <button
              type="button"
              disabled={!canEdit}
              onClick={() =>
                void onSave('narasi', key, {
                  capaian: draft.capaian ?? existing.capaian ?? '',
                  kendala: draft.kendala ?? existing.kendala ?? '',
                  solusi: draft.solusi ?? existing.solusi ?? '',
                  efisiensi: draft.efisiensi ?? existing.efisiensi ?? '',
                })
              }
              className="rounded-lg bg-[var(--accent)] px-4 py-2 text-sm font-semibold text-[var(--accent-fg)] disabled:opacity-50"
            >
              Simpan narasi
            </button>
          </section>
        );
      })}

      <section className="space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h3 className="font-display text-base font-semibold">
            Draf LKJIP (Bab III Akuntabilitas Kinerja)
          </h3>
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => void handleCopy()}
              className="inline-flex items-center gap-1.5 rounded-lg border border-[var(--line)] bg-[var(--surface)] px-3.5 py-2 text-xs font-semibold hover:border-[var(--accent)] hover:text-[var(--accent)]"
            >
              <Copy className="h-3.5 w-3.5" />
              <span>Salin draf</span>
            </button>
            <button
              type="button"
              onClick={handleDownload}
              className="inline-flex items-center gap-1.5 rounded-lg border border-[var(--line)] bg-[var(--surface)] px-3.5 py-2 text-xs font-semibold hover:border-[var(--accent)] hover:text-[var(--accent)]"
            >
              <Download className="h-3.5 w-3.5" />
              <span>Unduh untuk Word (.html)</span>
            </button>
            {copyMsg && <span className="text-xs text-[var(--muted)]">{copyMsg}</span>}
          </div>
        </div>

        <div className="overflow-x-auto rounded-xl border border-[var(--line)] bg-[var(--surface)] p-6 text-sm leading-relaxed">
          <div
            className="prose prose-sm max-w-none dark:prose-invert [&_h2]:font-display [&_h2]:text-lg [&_h2]:font-bold [&_h3]:mt-5 [&_h3]:font-display [&_h3]:text-base [&_h3]:font-semibold [&_table]:my-3 [&_table]:w-full [&_table]:border-collapse [&_th]:border [&_th]:border-[var(--line)] [&_th]:bg-[var(--surface-soft)] [&_th]:px-3 [&_th]:py-2 [&_th]:text-left [&_td]:border [&_td]:border-[var(--line)] [&_td]:px-3 [&_td]:py-2"
            dangerouslySetInnerHTML={{ __html: draftHtml }}
          />
        </div>
      </section>
    </div>
  );
}
