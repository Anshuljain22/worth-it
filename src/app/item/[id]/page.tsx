'use client';

/* eslint-disable @next/next/no-img-element */
import Link from 'next/link';
import { useParams, useRouter } from 'next/navigation';
import { Suspense, useEffect, useMemo, useState } from 'react';
import { useNotebook } from '@/components/NotebookProvider';
import { VerdictStamp } from '@/components/VerdictStamp';
import type { CollectionRecord, EntryRecord, ItemRecord, Verdict } from '@/lib/schemas/notebook';

function ItemDetailInner() {
  const params = useParams<{ id: string }>();
  const router = useRouter();
  const { store, ready, revision, notifyChange, pushUndo } = useNotebook();

  const [item, setItem] = useState<ItemRecord | null>(null);
  const [collection, setCollection] = useState<CollectionRecord | null>(null);
  const [entries, setEntries] = useState<EntryRecord[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!ready) return;
    let active = true;
    (async () => {
      const found = await store.getItem(params.id);
      if (!found) {
        if (active) {
          setItem(null);
          setLoading(false);
        }
        return;
      }
      const [col, itemEntries] = await Promise.all([
        store.getCollection(found.collectionId),
        store.listEntriesForItem(found.id),
      ]);
      if (!active) return;
      setItem(found);
      setCollection(col);
      setEntries(itemEntries);
      setLoading(false);
    })();
    return () => {
      active = false;
    };
  }, [params.id, ready, revision, store]);

  const dishSummary = useMemo(() => {
    const seen = new Map<string, { name: string; verdict: string; note: string }>();
    for (const entry of entries) {
      for (const sub of entry.subItems) {
        const key = sub.name.trim().toLowerCase();
        if (!key || seen.has(key)) continue;
        seen.set(key, { name: sub.name, verdict: sub.verdict, note: sub.note });
      }
    }
    const all = Array.from(seen.values());
    return {
      orderAgain: all.filter((d) => d.verdict === 'order_again'),
      skip: all.filter((d) => d.verdict === 'skip'),
    };
  }, [entries]);

  const handleOverride = async (verdict: Verdict | null) => {
    if (!item) return;
    await store.setManualVerdictOverride(item.id, verdict);
    notifyChange();
  };

  const handleDeleteItem = async () => {
    if (!item) return;
    const token = await store.deleteItem(item.id);
    pushUndo(`Deleted "${item.name}"`, token);
    notifyChange();
    router.push(collection ? `/c/${collection.slug}` : '/');
  };

  const handleDeleteEntry = async (entryId: string) => {
    const token = await store.deleteEntry(entryId);
    pushUndo('Deleted visit entry', token);
    notifyChange();
  };

  if (loading) {
    return <div className="h-48 animate-pulse border border-[var(--hairline)] bg-[var(--card)]" />;
  }

  if (!item) {
    return (
      <div className="border border-dashed border-[var(--hairline)] bg-[var(--card)] p-6">
        <h1 className="font-label text-xl font-bold">Item not found</h1>
        <Link
          href="/"
          className="mt-4 inline-flex min-h-[40px] items-center border border-[var(--ink)] px-3 py-1.5 font-label text-xs uppercase"
        >
          Back to Ledger
        </Link>
      </div>
    );
  }

  return (
    <div className="space-y-8">
      <section className="paper-grain border border-[var(--hairline)] bg-[var(--card)] p-5 sm:p-6">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            {collection ? (
              <Link
                href={`/c/${collection.slug}`}
                className="font-label text-xs uppercase tracking-wider text-[var(--muted-ink)] hover:text-[var(--ink)] hover:underline"
              >
                ← {collection.name}
              </Link>
            ) : null}
            <h1 className="mt-1 font-label text-2xl font-bold tracking-tight sm:text-3xl">
              {item.name}
            </h1>
            {item.area ? (
              <p className="mt-1 font-label text-sm text-[var(--muted-ink)]">{item.area}</p>
            ) : null}
            {item.recommendedBy ? (
              <p className="mt-2 font-notes text-sm text-[var(--muted-ink)]">
                Recommended by {item.recommendedBy}
                {item.recommendedNote ? ` — "${item.recommendedNote}"` : ''}
              </p>
            ) : null}
          </div>

          <VerdictStamp
            verdict={item.overallVerdict}
            status={item.status}
            score={item.overallScore}
            recommendedBy={item.recommendedBy}
            animate
          />
        </div>

        <div className="mt-5 flex flex-wrap items-center justify-between gap-3 border-t border-dashed border-[var(--hairline)] pt-4">
          <div className="flex flex-wrap items-center gap-2">
            {item.status === 'want_to_try' ? (
              <Link
                href={`/add?itemId=${item.id}&promote=true`}
                className="min-h-[42px] inline-flex items-center border-2 border-[var(--ink)] bg-[var(--ink)] px-4 py-2 font-label text-xs font-bold uppercase tracking-wider text-[var(--paper)]"
              >
                Tried it · Log First Visit
              </Link>
            ) : (
              <Link
                href={`/add?itemId=${item.id}`}
                className="min-h-[42px] inline-flex items-center border-2 border-[var(--ink)] bg-[var(--ink)] px-4 py-2 font-label text-xs font-bold uppercase tracking-wider text-[var(--paper)]"
              >
                + Log New Visit
              </Link>
            )}

            {item.status === 'tried' ? (
              <label className="inline-flex items-center gap-2 font-label text-xs text-[var(--muted-ink)]">
                <span>Override:</span>
                <select
                  aria-label="Override overall verdict"
                  value={item.manualVerdictOverride ?? 'auto'}
                  onChange={(e) =>
                    handleOverride(
                      e.target.value === 'auto' ? null : (e.target.value as Verdict),
                    )
                  }
                  className="min-h-[38px] border border-[var(--hairline)] bg-[var(--paper)] px-2 py-1 text-xs text-[var(--ink)]"
                >
                  <option value="auto">Auto (latest entry)</option>
                  <option value="go">Force Go</option>
                  <option value="maybe">Force Maybe</option>
                  <option value="skip">Force Skip</option>
                </select>
              </label>
            ) : null}
          </div>

          <button
            type="button"
            onClick={handleDeleteItem}
            className="min-h-[40px] border border-[var(--verdict-skip)] px-3 py-1.5 font-label text-xs uppercase tracking-wider text-[var(--verdict-skip)]"
          >
            Delete Item
          </button>
        </div>
      </section>

      {dishSummary.orderAgain.length > 0 || dishSummary.skip.length > 0 ? (
        <section aria-label="Dish verdicts" className="grid gap-4 sm:grid-cols-2">
          <div className="border border-[var(--verdict-go)] bg-[var(--card)] p-4">
            <h2 className="font-label text-xs font-bold uppercase tracking-wider text-[var(--verdict-go)]">
              Order Again
            </h2>
            {dishSummary.orderAgain.length === 0 ? (
              <p className="mt-2 font-notes text-sm text-[var(--muted-ink)]">None marked yet.</p>
            ) : (
              <ul className="mt-2 space-y-1.5">
                {dishSummary.orderAgain.map((d) => (
                  <li key={d.name} className="text-sm">
                    <span className="font-label font-bold">{d.name}</span>
                    {d.note ? (
                      <span className="ml-2 font-notes text-[var(--muted-ink)]">— {d.note}</span>
                    ) : null}
                  </li>
                ))}
              </ul>
            )}
          </div>

          <div className="border border-[var(--verdict-skip)] bg-[var(--card)] p-4">
            <h2 className="font-label text-xs font-bold uppercase tracking-wider text-[var(--verdict-skip)]">
              Skip
            </h2>
            {dishSummary.skip.length === 0 ? (
              <p className="mt-2 font-notes text-sm text-[var(--muted-ink)]">None marked.</p>
            ) : (
              <ul className="mt-2 space-y-1.5">
                {dishSummary.skip.map((d) => (
                  <li key={d.name} className="text-sm">
                    <span className="font-label font-bold">{d.name}</span>
                    {d.note ? (
                      <span className="ml-2 font-notes text-[var(--muted-ink)]">— {d.note}</span>
                    ) : null}
                  </li>
                ))}
              </ul>
            )}
          </div>
        </section>
      ) : null}

      {Object.keys(item.attributes).length > 0 ? (
        <section aria-labelledby="details-heading" className="border border-[var(--hairline)] bg-[var(--card)] p-4">
          <h2 id="details-heading" className="font-label text-sm font-bold uppercase tracking-wider">
            Details
          </h2>
          <dl className="mt-3 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {Object.entries(item.attributes)
              .filter(([key, val]) => key !== 'checkInDismissedMilestone' && val !== '' && val !== null && val !== undefined)
              .map(([key, val]) => {
                const display =
                  typeof val === 'object' && val !== null && 'amount' in val
                    ? `₹${(val as { amount: number }).amount}`
                    : Array.isArray(val)
                      ? val.join(', ')
                      : typeof val === 'boolean'
                        ? val
                          ? 'Yes'
                          : 'No'
                        : String(val);
                const fieldLabel =
                  collection?.fields.find((f) => f.key === key)?.label ?? key;
                return (
                  <div key={key} className="border-t border-dashed border-[var(--hairline)] pt-2">
                    <dt className="font-label text-xs uppercase text-[var(--muted-ink)]">
                      {fieldLabel}
                    </dt>
                    <dd className="mt-0.5 font-sans text-sm">{display}</dd>
                  </div>
                );
              })}
          </dl>
        </section>
      ) : null}

      <section aria-labelledby="timeline-heading" className="space-y-4">
        <h2 id="timeline-heading" className="font-label text-lg font-bold">
          Visit & Use Timeline ({entries.length})
        </h2>

        {entries.length === 0 ? (
          <p className="border border-dashed border-[var(--hairline)] bg-[var(--card)] p-5 font-notes text-[var(--muted-ink)]">
            No visits logged yet. Tap &ldquo;Tried it&rdquo; above once you visit.
          </p>
        ) : (
          <div className="space-y-4">
            {entries.map((entry) => (
              <article
                key={entry.id}
                className="border border-[var(--hairline)] bg-[var(--card)] p-4"
              >
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div className="space-y-1">
                    <time className="font-label text-xs tabular-nums text-[var(--muted-ink)]">
                      {entry.visitedAt.slice(0, 10)}
                    </time>
                    {entry.reason ? (
                      <p className="font-notes text-base text-[var(--ink)]">{entry.reason}</p>
                    ) : null}
                  </div>
                  <VerdictStamp verdict={entry.verdict} score={entry.score} compact />
                </div>

                {entry.notes ? (
                  <p className="mt-2 max-w-[70ch] font-notes text-sm text-[var(--muted-ink)]">
                    {entry.notes}
                  </p>
                ) : null}

                {entry.subItems.length > 0 ? (
                  <ul className="mt-3 flex flex-wrap gap-2">
                    {entry.subItems.map((sub) => (
                      <li
                        key={sub.id}
                        className="border border-[var(--hairline)] bg-[var(--paper)] px-2.5 py-1 font-label text-xs"
                      >
                        <span className="font-bold">{sub.name}</span> ·{' '}
                        <span className="uppercase">{sub.verdict.replace('_', ' ')}</span>
                        {sub.note ? ` (${sub.note})` : ''}
                      </li>
                    ))}
                  </ul>
                ) : null}

                {entry.photos.length > 0 ? (
                  <div className="mt-3 grid grid-cols-2 gap-2 sm:grid-cols-4">
                    {entry.photos.map((photo) => (
                      <img
                        key={photo.id}
                        src={photo.dataUrl}
                        alt={`${item.name} visit`}
                        className="h-28 w-full border border-[var(--hairline)] object-cover"
                      />
                    ))}
                  </div>
                ) : null}

                <div className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t border-dashed border-[var(--hairline)] pt-2.5 font-label text-xs text-[var(--muted-ink)]">
                  <div className="flex flex-wrap gap-3 tabular-nums">
                    {entry.pricePaid ? (
                      <span>
                        ₹{entry.pricePaid.amount}
                        {entry.pricePaid.coverage ? ` ${entry.pricePaid.coverage}` : ''}
                      </span>
                    ) : null}
                    {entry.whoWith ? <span>With {entry.whoWith}</span> : null}
                  </div>
                  <button
                    type="button"
                    onClick={() => handleDeleteEntry(entry.id)}
                    className="min-h-[34px] text-[var(--verdict-skip)] hover:underline"
                  >
                    Delete visit
                  </button>
                </div>
              </article>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}

export default function ItemDetailPage() {
  return (
    <Suspense fallback={<div className="h-48 animate-pulse border border-[var(--hairline)] bg-[var(--card)]" />}>
      <ItemDetailInner />
    </Suspense>
  );
}
