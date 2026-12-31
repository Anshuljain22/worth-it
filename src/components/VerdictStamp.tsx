'use client';

import type { ItemStatus, Verdict } from '@/lib/schemas/notebook';

interface VerdictStampProps {
  verdict: Verdict | null;
  status?: ItemStatus;
  score?: number | null;
  recommendedBy?: string;
  animate?: boolean;
  compact?: boolean;
}

const VERDICT_META: Record<
  Verdict,
  { label: string; colorVar: string }
> = {
  go: { label: 'Go', colorVar: 'var(--verdict-go)' },
  maybe: { label: 'Maybe', colorVar: 'var(--verdict-maybe)' },
  skip: { label: 'Skip', colorVar: 'var(--verdict-skip)' },
};

export function VerdictStamp({
  verdict,
  status = 'tried',
  score = null,
  recommendedBy = '',
  animate = false,
  compact = false,
}: VerdictStampProps) {
  if (status === 'want_to_try' || verdict === null) {
    return (
      <span
        className={`inline-flex items-center gap-1.5 border border-dashed border-[var(--muted-ink)] text-[var(--muted-ink)] font-label uppercase tracking-wider ${
          compact ? 'px-2 py-0.5 text-[11px]' : 'px-2.5 py-1 text-xs'
        }`}
      >
        <svg
          aria-hidden="true"
          className="h-3.5 w-3.5 shrink-0"
          viewBox="0 0 20 20"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.75"
        >
          <path d="M5 3.5h10v13l-5-3-5 3z" />
        </svg>
        <span>Want to try</span>
        {recommendedBy ? (
          <span className="normal-case tracking-normal opacity-90">· by {recommendedBy}</span>
        ) : null}
      </span>
    );
  }

  const meta = VERDICT_META[verdict];

  return (
    <span className="inline-flex items-center gap-2">
      <span
        style={{ color: meta.colorVar, borderColor: meta.colorVar }}
        className={`inline-flex items-center gap-1.5 border-2 font-label font-bold uppercase tracking-wider -rotate-1 ${
          compact ? 'px-2 py-0.5 text-xs' : 'px-3 py-1 text-sm'
        } ${animate ? 'stamp-animate' : ''}`}
      >
        {verdict === 'go' ? (
          <svg
            aria-hidden="true"
            className="h-4 w-4 shrink-0"
            viewBox="0 0 20 20"
            fill="none"
            stroke="currentColor"
            strokeWidth="2"
          >
            <circle cx="10" cy="10" r="8" />
            <path d="M6.5 10.2 9 12.7l4.7-5" />
          </svg>
        ) : null}
        {verdict === 'maybe' ? (
          <svg
            aria-hidden="true"
            className="h-4 w-4 shrink-0"
            viewBox="0 0 20 20"
            fill="none"
            stroke="currentColor"
            strokeWidth="2"
          >
            <polygon points="10,1.5 18.5,10 10,18.5 1.5,10" />
            <path d="M6.8 10.4c.9-1.1 1.7-1.1 2.6 0 .9 1.1 1.7 1.1 2.6 0 .4-.5.8-.8 1.2-.8" />
          </svg>
        ) : null}
        {verdict === 'skip' ? (
          <svg
            aria-hidden="true"
            className="h-4 w-4 shrink-0"
            viewBox="0 0 20 20"
            fill="none"
            stroke="currentColor"
            strokeWidth="2"
          >
            <rect x="2.5" y="2.5" width="15" height="15" />
            <path d="M6.5 6.5l7 7M13.5 6.5l-7 7" />
          </svg>
        ) : null}
        <span>{meta.label}</span>
      </span>

      {score !== null && score !== undefined ? (
        <span className="font-label tabular-nums border border-[var(--hairline)] bg-[var(--card)] px-2 py-0.5 text-xs text-[var(--ink)]">
          {score}/10
        </span>
      ) : null}
    </span>
  );
}
