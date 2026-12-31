'use client';

import Link from 'next/link';
import type { LabelKind } from '@/design/tokens';
import type { EntryRecord, ItemRecord } from '@/lib/schemas/notebook';
import { VerdictStamp } from './VerdictStamp';

interface CategoryLabelProps {
  item: ItemRecord;
  labelKind: LabelKind;
  collectionName: string;
  latestEntry?: EntryRecord | null;
  onPromoteWantToTry?: (item: ItemRecord) => void;
}

const SURFACE_STYLES: Record<
  LabelKind,
  { surface: string; accent: string; tagText: string; frameClass: string }
> = {
  receipt: {
    surface: 'var(--label-receipt-surface)',
    accent: 'var(--label-receipt-accent)',
    tagText: 'Receipt',
    frameClass: 'border border-dashed border-[var(--hairline)]',
  },
  bottle: {
    surface: 'var(--label-bottle-surface)',
    accent: 'var(--label-bottle-accent)',
    tagText: 'Bottle Tag',
    frameClass: 'border border-[var(--hairline)]',
  },
  ticket: {
    surface: 'var(--label-ticket-surface)',
    accent: 'var(--label-ticket-accent)',
    tagText: 'Ticket Stub',
    frameClass: 'border border-[var(--hairline)]',
  },
  coaster: {
    surface: 'var(--label-coaster-surface)',
    accent: 'var(--label-coaster-accent)',
    tagText: 'Coaster',
    frameClass: 'border-2 border-[var(--label-coaster-accent)]',
  },
  plain: {
    surface: 'var(--label-plain-surface)',
    accent: 'var(--label-plain-accent)',
    tagText: 'Tag',
    frameClass: 'border border-[var(--hairline)]',
  },
};

export function CategoryLabel({
  item,
  labelKind,
  collectionName,
  latestEntry = null,
  onPromoteWantToTry,
}: CategoryLabelProps) {
  const style = SURFACE_STYLES[labelKind];
  const orderAgainDishes =
    latestEntry?.subItems.filter((s) => s.verdict === 'order_again').slice(0, 3) ?? [];
  const skipDishes =
    latestEntry?.subItems.filter((s) => s.verdict === 'skip').slice(0, 2) ?? [];
  const priceDisplay = latestEntry?.pricePaid
    ? `₹${latestEntry.pricePaid.amount}${latestEntry.pricePaid.coverage ? ` ${latestEntry.pricePaid.coverage}` : ''}`
    : null;

  return (
    <article
      style={{ backgroundColor: style.surface }}
      className={`paper-grain relative flex flex-col justify-between p-4 sm:p-5 ${style.frameClass}`}
    >
      {/* Physical label trim cues */}
      {labelKind === 'bottle' ? (
        <span
          aria-hidden="true"
          className="mx-auto mb-3 block h-3 w-3 rounded-full border border-[var(--hairline)] bg-[var(--paper)]"
        />
      ) : null}

      {labelKind === 'ticket' ? (
        <div
          style={{ borderColor: style.accent }}
          className="mb-3 flex items-center justify-between border-b border-dashed pb-2 font-label text-xs uppercase tracking-wider"
        >
          <span style={{ color: style.accent }}>{collectionName}</span>
          {item.area ? <span className="text-[var(--muted-ink)]">{item.area}</span> : null}
        </div>
      ) : (
        <div className="mb-2 flex items-center justify-between gap-2 font-label text-xs uppercase tracking-wider">
          <span style={{ color: style.accent }}>{collectionName}</span>
          {item.area ? <span className="text-[var(--muted-ink)]">{item.area}</span> : null}
        </div>
      )}

      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0 flex-1">
          <h3 className="font-label text-lg font-bold leading-snug text-[var(--ink)]">
            <Link
              href={`/item/${item.id}`}
              className="underline-offset-4 hover:underline focus-visible:underline"
            >
              {item.name}
            </Link>
          </h3>

          {item.status === 'want_to_try' && item.recommendedNote ? (
            <p className="mt-2 font-notes text-base leading-relaxed text-[var(--ink)]">
              {item.recommendedNote}
            </p>
          ) : latestEntry?.reason ? (
            <p className="mt-2 font-notes text-base leading-relaxed text-[var(--ink)]">
              {latestEntry.reason}
            </p>
          ) : null}
        </div>

        <VerdictStamp
          verdict={item.overallVerdict}
          status={item.status}
          score={item.overallScore}
          recommendedBy={item.recommendedBy}
          compact
        />
      </div>

      {/* Category-specific quick strip */}
      {labelKind === 'receipt' && (orderAgainDishes.length > 0 || skipDishes.length > 0) ? (
        <div className="mt-3 space-y-1 border-t border-dashed border-[var(--hairline)] pt-2.5 text-xs">
          {orderAgainDishes.length > 0 ? (
            <p className="font-label text-[var(--verdict-go)]">
              ORDER AGAIN: {orderAgainDishes.map((d) => d.name).join(', ')}
            </p>
          ) : null}
          {skipDishes.length > 0 ? (
            <p className="font-label text-[var(--verdict-skip)]">
              SKIP: {skipDishes.map((d) => d.name).join(', ')}
            </p>
          ) : null}
        </div>
      ) : null}

      {labelKind === 'bottle' &&
      (item.attributes.topNotes || item.attributes.heartNotes || item.attributes.baseNotes) ? (
        <p className="mt-3 border-t border-dashed border-[var(--hairline)] pt-2 font-label text-xs text-[var(--muted-ink)]">
          {[item.attributes.topNotes, item.attributes.heartNotes, item.attributes.baseNotes]
            .filter(Boolean)
            .join(' · ')}
        </p>
      ) : null}

      {labelKind === 'coaster' && (item.attributes.servingStyle || item.attributes.pairing) ? (
        <p className="mt-3 border-t border-dashed border-[var(--hairline)] pt-2 font-label text-xs text-[var(--muted-ink)]">
          {[item.attributes.servingStyle, item.attributes.pairing].filter(Boolean).join(' · ')}
        </p>
      ) : null}

      <div className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t border-dashed border-[var(--hairline)] pt-2.5 font-label text-xs text-[var(--muted-ink)]">
        <div className="flex flex-wrap items-center gap-2">
          {priceDisplay ? <span className="tabular-nums text-[var(--ink)]">{priceDisplay}</span> : null}
          {item.tags.slice(0, 3).map((tag) => (
            <span key={tag} className="border border-[var(--hairline)] px-1.5 py-0.5">
              #{tag}
            </span>
          ))}
        </div>

        <div className="flex items-center gap-2">
          {item.status === 'want_to_try' && onPromoteWantToTry ? (
            <button
              type="button"
              onClick={() => onPromoteWantToTry(item)}
              className="min-h-[36px] border border-[var(--ink)] bg-[var(--card)] px-2.5 py-1 font-label text-xs font-bold uppercase tracking-wider text-[var(--ink)] hover:bg-[var(--ink)] hover:text-[var(--paper)]"
            >
              Tried it
            </button>
          ) : null}
          <Link
            href={`/item/${item.id}`}
            className="min-h-[36px] inline-flex items-center px-1.5 text-[var(--ink)] underline-offset-4 hover:underline"
          >
            Open →
          </Link>
        </div>
      </div>
    </article>
  );
}
