'use client';

import Link from 'next/link';
import { useEffect, useMemo, useState } from 'react';
import { useNotebook } from '@/components/NotebookProvider';
import { VerdictStamp } from '@/components/VerdictStamp';
import { pickForUs, rankAnswerPicks } from '@/lib/answer/ranker';
import { searchDishes } from '@/lib/search';
import type { CollectionRecord, EntryRecord, ItemRecord } from '@/lib/schemas/notebook';

export default function AnswerModePage() {
  const { store, ready, revision } = useNotebook();

  const [tab, setTab] = useState<'picks' | 'dishes'>('picks');
  const [collections, setCollections] = useState<CollectionRecord[]>([]);
  const [items, setItems] = useState<ItemRecord[]>([]);
  const [entries, setEntries] = useState<EntryRecord[]>([]);
  const [nowIso, setNowIso] = useState<string>('');

  const [collectionId, setCollectionId] = useState('');
  const [tagsInput, setTagsInput] = useState('');
  const [vibe, setVibe] = useState('');
  const [maxBudget, setMaxBudget] = useState('');
  const [area, setArea] = useState('');
  const [pickedId, setPickedId] = useState<string | null>(null);
  const [dishQuery, setDishQuery] = useState('');

  useEffect(() => {
    if (!ready) return;
    let active = true;
    (async () => {
      const [cols, allItems, allEntries] = await Promise.all([
        store.listCollections(),
        store.listAllItems(),
        store.listAllEntries(),
      ]);
      if (!active) return;
      setCollections(cols);
      setItems(allItems);
      setEntries(allEntries);
      setNowIso(new Date().toISOString());
    })();
    return () => {
      active = false;
    };
  }, [ready, revision, store]);

  const picks = useMemo(() => {
    const tags = tagsInput
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean);
    const budgetNum = maxBudget.trim() ? Number(maxBudget) : null;

    return rankAnswerPicks({
      items,
      entries,
      nowIso: nowIso || '1970-01-01T00:00:00.000Z',
      query: {
        collectionId: collectionId || undefined,
        tags,
        vibe,
        maxBudget: budgetNum !== null && !Number.isNaN(budgetNum) ? budgetNum : null,
        area,
      },
    });
  }, [area, collectionId, entries, items, maxBudget, nowIso, tagsInput, vibe]);

  const dishMatches = useMemo(
    () => searchDishes(items, entries, dishQuery),
    [dishQuery, entries, items],
  );

  const handlePickForUs = () => {
    const chosen = pickForUs(picks);
    setPickedId(chosen?.item.id ?? null);
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4 border-b border-dashed border-[var(--hairline)] pb-4">
        <div>
          <h1 className="font-label text-2xl font-bold tracking-tight">Answer Mode</h1>
          <p className="mt-1 font-notes text-base text-[var(--muted-ink)]">
            Turn your notebook into three confident picks or look up where a dish was worth repeating.
          </p>
        </div>

        <div className="flex gap-2" role="tablist" aria-label="Answer mode views">
          <button
            type="button"
            role="tab"
            aria-selected={tab === 'picks'}
            onClick={() => setTab('picks')}
            className={`min-h-[40px] border px-3.5 py-1.5 font-label text-xs uppercase tracking-wider ${
              tab === 'picks'
                ? 'border-[var(--ink)] bg-[var(--ink)] font-bold text-[var(--paper)]'
                : 'border-[var(--hairline)] bg-[var(--card)] text-[var(--muted-ink)]'
            }`}
          >
            Find 3 Picks
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={tab === 'dishes'}
            onClick={() => setTab('dishes')}
            className={`min-h-[40px] border px-3.5 py-1.5 font-label text-xs uppercase tracking-wider ${
              tab === 'dishes'
                ? 'border-[var(--ink)] bg-[var(--ink)] font-bold text-[var(--paper)]'
                : 'border-[var(--hairline)] bg-[var(--card)] text-[var(--muted-ink)]'
            }`}
          >
            Dish Search
          </button>
        </div>
      </div>

      {tab === 'picks' ? (
        <div className="space-y-6">
          <section
            aria-label="Recommendation filters"
            className="grid gap-3 border border-[var(--hairline)] bg-[var(--card)] p-4 sm:grid-cols-2 lg:grid-cols-5"
          >
            <label htmlFor="answer-collection" className="block space-y-1">
              <span className="font-label text-xs uppercase text-[var(--muted-ink)]">
                Collection
              </span>
              <select
                id="answer-collection"
                name="collection"
                value={collectionId}
                onChange={(e) => {
                  setCollectionId(e.target.value);
                  setPickedId(null);
                }}
                className="min-h-[42px] w-full border border-[var(--hairline)] bg-[var(--paper)] px-2.5 text-sm"
              >
                <option value="">All collections</option>
                {collections.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name}
                  </option>
                ))}
              </select>
            </label>

            <label htmlFor="answer-tags" className="block space-y-1">
              <span className="font-label text-xs uppercase text-[var(--muted-ink)]">
                Occasion / Tags
              </span>
              <input
                id="answer-tags"
                name="tags"
                type="text"
                value={tagsInput}
                onChange={(e) => {
                  setTagsInput(e.target.value);
                  setPickedId(null);
                }}
                placeholder="family, date-night"
                className="min-h-[42px] w-full border border-[var(--hairline)] bg-[var(--paper)] px-2.5 text-sm"
              />
            </label>

            <label htmlFor="answer-budget" className="block space-y-1">
              <span className="font-label text-xs uppercase text-[var(--muted-ink)]">
                Max Budget (₹)
              </span>
              <input
                id="answer-budget"
                name="maxBudget"
                type="number"
                min="0"
                value={maxBudget}
                onChange={(e) => {
                  setMaxBudget(e.target.value);
                  setPickedId(null);
                }}
                placeholder="1000"
                className="min-h-[42px] w-full border border-[var(--hairline)] bg-[var(--paper)] px-2.5 text-sm tabular-nums"
              />
            </label>

            <label htmlFor="answer-area" className="block space-y-1">
              <span className="font-label text-xs uppercase text-[var(--muted-ink)]">Area</span>
              <input
                id="answer-area"
                name="area"
                type="text"
                value={area}
                onChange={(e) => {
                  setArea(e.target.value);
                  setPickedId(null);
                }}
                placeholder="Any area"
                className="min-h-[42px] w-full border border-[var(--hairline)] bg-[var(--paper)] px-2.5 text-sm"
              />
            </label>

            <label htmlFor="answer-vibe" className="block space-y-1">
              <span className="font-label text-xs uppercase text-[var(--muted-ink)]">Vibe</span>
              <input
                id="answer-vibe"
                name="vibe"
                type="text"
                value={vibe}
                onChange={(e) => {
                  setVibe(e.target.value);
                  setPickedId(null);
                }}
                placeholder="quiet, spicy"
                className="min-h-[42px] w-full border border-[var(--hairline)] bg-[var(--paper)] px-2.5 text-sm"
              />
            </label>
          </section>

          <div className="flex flex-wrap items-center justify-between gap-3">
            <h2 className="font-label text-lg font-bold">
              Top Picks ({picks.length})
            </h2>
            <button
              type="button"
              disabled={picks.length === 0}
              onClick={handlePickForUs}
              className="min-h-[44px] border-2 border-[var(--verdict-go)] bg-[var(--verdict-go)] px-4 py-2 font-label text-xs font-bold uppercase tracking-wider text-[var(--paper)] disabled:opacity-40"
            >
              Pick for us
            </button>
          </div>

          {picks.length === 0 ? (
            <div className="border border-dashed border-[var(--hairline)] bg-[var(--card)] p-6">
              <p className="font-notes text-base text-[var(--muted-ink)]">
                No tried Go or Maybe items matched those filters. Try widening budget or clearing tags.
              </p>
            </div>
          ) : (
            <div className="grid gap-4 md:grid-cols-3">
              {picks.map((pick) => {
                const chosen = pickedId === pick.item.id;
                return (
                  <article
                    key={pick.item.id}
                    className={`paper-grain flex flex-col justify-between border bg-[var(--card)] p-5 ${
                      chosen
                        ? 'border-2 border-[var(--verdict-go)]'
                        : 'border-[var(--hairline)]'
                    }`}
                  >
                    <div>
                      {chosen ? (
                        <p className="mb-2 font-label text-xs font-bold uppercase tracking-wider text-[var(--verdict-go)]">
                          Picked for you
                        </p>
                      ) : null}

                      <div className="flex items-start justify-between gap-2">
                        <div>
                          <h3 className="font-label text-lg font-bold">
                            <Link href={`/item/${pick.item.id}`} className="hover:underline">
                              {pick.item.name}
                            </Link>
                          </h3>
                          {pick.item.area ? (
                            <p className="font-label text-xs text-[var(--muted-ink)]">
                              {pick.item.area}
                            </p>
                          ) : null}
                        </div>
                        <VerdictStamp verdict={pick.item.overallVerdict} compact />
                      </div>

                      {pick.latestReason ? (
                        <p className="mt-3 font-notes text-base text-[var(--ink)]">
                          &ldquo;{pick.latestReason}&rdquo;
                        </p>
                      ) : null}

                      {pick.orderAgainDishes.length > 0 ? (
                        <p className="mt-3 font-label text-xs text-[var(--verdict-go)]">
                          ORDER AGAIN: {pick.orderAgainDishes.join(', ')}
                        </p>
                      ) : null}
                    </div>

                    <div className="mt-4 border-t border-dashed border-[var(--hairline)] pt-2.5 font-label text-xs text-[var(--muted-ink)]">
                      <p>Why it matched: {pick.reasons.join(' · ')}</p>
                    </div>
                  </article>
                );
              })}
            </div>
          )}
        </div>
      ) : (
        <div className="space-y-5">
          <label htmlFor="answer-dish-search" className="block space-y-1.5 border border-[var(--hairline)] bg-[var(--card)] p-4">
            <span className="font-label text-xs uppercase tracking-wider text-[var(--muted-ink)]">
              Search Dishes Marked Order Again
            </span>
            <input
              id="answer-dish-search"
              name="dishQuery"
              type="search"
              value={dishQuery}
              onChange={(e) => setDishQuery(e.target.value)}
              placeholder="e.g. butter chicken, masala dosa"
              className="min-h-[44px] w-full border border-[var(--hairline)] bg-[var(--paper)] px-3 py-2 text-base"
            />
          </label>

          {dishQuery.trim() && dishMatches.length === 0 ? (
            <p className="border border-dashed border-[var(--hairline)] bg-[var(--card)] p-5 font-notes text-[var(--muted-ink)]">
              No restaurants currently have &ldquo;{dishQuery}&rdquo; marked Order again.
            </p>
          ) : null}

          <div className="space-y-3">
            {dishMatches.map((match) => (
              <div
                key={`${match.item.id}-${match.dishName}`}
                className="flex flex-wrap items-center justify-between gap-3 border border-[var(--hairline)] bg-[var(--card)] p-4"
              >
                <div>
                  <p className="font-label text-base font-bold">{match.dishName}</p>
                  <p className="mt-0.5 text-sm">
                    at{' '}
                    <Link href={`/item/${match.item.id}`} className="font-bold underline">
                      {match.item.name}
                    </Link>
                    {match.item.area ? ` (${match.item.area})` : ''}
                  </p>
                  {match.dishNote ? (
                    <p className="mt-1 font-notes text-sm text-[var(--muted-ink)]">
                      {match.dishNote}
                    </p>
                  ) : null}
                </div>

                <div className="text-right font-label text-xs tabular-nums text-[var(--muted-ink)]">
                  <p>{match.visitedAt.slice(0, 10)}</p>
                  {match.pricePaid ? <p>₹{match.pricePaid.amount}</p> : null}
                </div>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
