'use client';

import type { DishVerdict } from '@/lib/schemas/notebook';

export interface DraftSubItem {
  id: string;
  name: string;
  verdict: DishVerdict;
  note: string;
}

interface DishVerdictRowProps {
  dish: DraftSubItem;
  onChange: (next: DraftSubItem) => void;
  onRemove: () => void;
}

const DISH_OPTIONS: Array<{ value: DishVerdict; label: string; colorClass: string }> = [
  {
    value: 'order_again',
    label: 'Order again',
    colorClass: 'border-[var(--verdict-go)] text-[var(--verdict-go)]',
  },
  {
    value: 'fine',
    label: 'Fine',
    colorClass: 'border-[var(--verdict-maybe)] text-[var(--verdict-maybe)]',
  },
  {
    value: 'skip',
    label: 'Skip',
    colorClass: 'border-[var(--verdict-skip)] text-[var(--verdict-skip)]',
  },
];

export function DishVerdictRow({ dish, onChange, onRemove }: DishVerdictRowProps) {
  return (
    <div className="flex flex-col gap-2 border border-dashed border-[var(--hairline)] bg-[var(--paper)] p-3 sm:flex-row sm:items-center">
      <input
        type="text"
        value={dish.name}
        onChange={(e) => onChange({ ...dish, name: e.target.value })}
        placeholder="Dish or item name"
        aria-label="Sub-item name"
        className="min-h-[40px] flex-1 border border-[var(--hairline)] bg-[var(--card)] px-3 py-1.5 text-sm text-[var(--ink)]"
      />

      <div className="flex flex-wrap items-center gap-1.5" role="group" aria-label="Dish verdict">
        {DISH_OPTIONS.map((opt) => {
          const selected = dish.verdict === opt.value;
          return (
            <button
              key={opt.value}
              type="button"
              onClick={() => onChange({ ...dish, verdict: opt.value })}
              aria-pressed={selected}
              className={`min-h-[36px] border px-2 py-1 font-label text-xs uppercase tracking-wider ${
                selected
                  ? `${opt.colorClass} bg-[var(--card)] font-bold`
                  : 'border-[var(--hairline)] text-[var(--muted-ink)] hover:text-[var(--ink)]'
              }`}
            >
              {opt.label}
            </button>
          );
        })}
      </div>

      <input
        type="text"
        value={dish.note}
        onChange={(e) => onChange({ ...dish, note: e.target.value })}
        placeholder="Short note (optional)"
        aria-label="Sub-item note"
        className="min-h-[40px] sm:w-40 border border-[var(--hairline)] bg-[var(--card)] px-2.5 py-1.5 text-sm text-[var(--ink)]"
      />

      <button
        type="button"
        onClick={onRemove}
        aria-label={`Remove ${dish.name || 'dish'}`}
        className="min-h-[36px] px-2 font-label text-xs uppercase text-[var(--muted-ink)] hover:text-[var(--verdict-skip)]"
      >
        Remove
      </button>
    </div>
  );
}
