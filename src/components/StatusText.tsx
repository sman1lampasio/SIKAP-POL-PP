import type { Tone } from '../utils/calculations';

const TONE_CLASS: Record<Tone, string> = {
  ok: 'text-[var(--ok)]',
  warn: 'text-[var(--warn)]',
  bad: 'text-[var(--bad)]',
  mut: 'text-[var(--muted)]',
};

const SYM_BG: Record<Tone, string> = {
  ok: 'bg-[var(--ok-bg)] text-[var(--ok)]',
  warn: 'bg-[var(--warn-bg)] text-[var(--warn)]',
  bad: 'bg-[var(--bad-bg)] text-[var(--bad)]',
  mut: 'bg-[var(--neutral-bg)] text-[var(--muted)]',
};

export function StatusLabel({ text, tone }: { text: string; tone: Tone }) {
  return <span className={`text-xs font-semibold whitespace-nowrap ${TONE_CLASS[tone]}`}>{text}</span>;
}

export function DeadlineGlyph({
  glyph,
  tone,
  title,
}: {
  glyph: string;
  tone: Tone;
  title: string;
}) {
  return (
    <span
      title={title}
      aria-label={title}
      className={`inline-flex h-6 min-w-6 items-center justify-center rounded px-1.5 text-xs font-bold ${SYM_BG[tone]}`}
    >
      {glyph}
    </span>
  );
}

export function ProgressBar({ value, gold = false }: { value: number | null; gold?: boolean }) {
  const pct = Math.max(0, Math.min(100, value || 0));
  return (
    <div className="mt-1.5 h-1.5 w-full min-w-[72px] overflow-hidden rounded-full bg-[var(--neutral-bg)]">
      <div
        className={`progress-fill h-full rounded-full ${gold ? 'bg-[var(--gold)]' : 'bg-[var(--accent)]'}`}
        style={{ width: `${pct}%` }}
      />
    </div>
  );
}
