'use client';

import Link from 'next/link';
import { useParams, useRouter, useSearchParams } from 'next/navigation';
import { Suspense, useEffect, useMemo, useState } from 'react';
import { CategoryLabel } from '@/components/CategoryLabel';
import { useNotebook } from '@/components/NotebookProvider';
import { filterAndSortItems, type SortOption } from '@/lib/search';
import type {
  CollectionRecord,
  EntryRecord,
  ItemRecord,
  ItemStatus,
  Verdict,
} from '@/lib/schemas/notebook';

function CollectionViewInner() {
  const params = useParams<{ slug: string }>();
  const router = useRouter();
  const searchParams = useSearchParams();
  const { store, ready, revision, notifyChange, pushUndo } = useNotebook();

  const [collection, setCollection] = useState<CollectionRecord | null>(null);
  const [items, setItems] = useState<ItemRecord[]>([]);
  const [entries, setEntries] = useState<EntryRecord[]>([]);
  const [loading, setLoading] = useState(true);

  const verdictParam = (searchParams.get('verdict') as Verdict | 'all' | null) ?? 'all';
  const statusParam = (searchParams.get('status') as ItemStatus | 'all' | null) ?? 'all';
  const tagParam = searchParams.get('tag') ?? '';
  const queryParam = searchParams.get('q') ?? '';
  const sortParam = (searchParams.get('sort') as SortOption | null) ?? 'recent';

  useEffect(() => {
    if (!ready) return;
    let active = true;
    (async () => {
      const col = await store.getCollectionBySlug(params.slug);
      if (!col) {
        if (active) {
          setCollection(null);
          setLoading(false);
        }
        return;
      }
      const [colItems, allEntries] = await Promise.all([
        store.listItemsByCollection(col.id),
        store.listAllEntries(),
      ]);
      if (!active) return;
      setCollection(col);
      setItems(colItems);
      setEntries(allEntries);
      setLoading(false);
    })();
    return () => {
      active = false;
    };
  }, [params.slug, ready, revision, store]);

  const setParam = (key: string, value: string) => {
    const next = new URLSearchParams(searchParams.toString());
    if (!value || value === 'all') {
      next.delete(key);
    } else {
      next.set(key, value);
    }
    const qs = next.toString();
    router.replace(qs ? `/c/${params.slug}?${qs}` : `/c/${params.slug}`);
  };

  const latestEntryByItem = useMemo(() => {
    const map = new Map<string, EntryRecord>();
    for (const entry of entries) {
      if (!map.has(entry.itemId)) map.set(entry.itemId, entry);
    }
    return map;
  }, [entries]);

  const allTags = useMemo(() => {
    const set = new Set<string>();
    for (const item of items) {
      item.tags.forEach((t) => set.add(t));
    }
    return Array.from(set).sort();
  }, [items]);

  const filteredItems = useMemo(
    () =>
      filterAndSortItems(items, entries, {
        verdict: verdictParam,
        status: statusParam,
        tag: tagParam,
        query: queryParam,
        sort: sortParam,
      }),
    [entries, items, queryParam, sortParam, statusParam, tagParam, verdictParam],
  );

  const handleDeleteCollection = async () => {
    if (!collection || collection.isBuiltIn) return;
    const token = await store.deleteCollection(collection.id);
    pushUndo(`Deleted collection "${collection.name}"`, token);
    notifyChange();
    router.push('/');
  };

  if (loading) {
    return <div className="h-40 animate-pulse border border-[var(--hairline)] bg-[var(--card)]" />;
  }

  if (!collection) {
    return (
      <div className="border border-dashed border-[var(--hairline)] bg-[var(--card)] p-6">
        <h1 className="font-label text-xl font-bold">Collection not found</h1>
        <p className="mt-2 font-notes text-[var(--muted-ink)]">
          This collection may have been deleted.
        </p>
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
    <div className="space-y-6">
      <section className="flex flex-wrap items-end justify-between gap-4 border-b border-dashed border-[var(--hairline)] pb-5">
        <div>
          <h1 className="font-label text-2xl font-bold tracking-tight sm:text-3xl">
            {collection.name}
          </h1>
          <p className="mt-1 font-label text-xs uppercase tracking-wider text-[var(--muted-ink)]">
            {collection.labelKind} label · {items.length} items
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Link
            href={`/add?collection=${collection.slug}`}
            className="min-h-[44px] inline-flex items-center border-2 border-[var(--ink)] bg-[var(--ink)] px-4 py-2 font-label text-xs font-bold uppercase tracking-wider text-[var(--paper)]"
          >
            + Add to {collection.name}
          </Link>
          {!collection.isBuiltIn ? (
            <button
              type="button"
              onClick={handleDeleteCollection}
              className="min-h-[44px] border border-[var(--verdict-skip)] px-3 py-2 font-label text-xs uppercase tracking-wider text-[var(--verdict-skip)]"
            >
              Delete
            </button>
          ) : null}
        </div>
      </section>

      <section aria-label="Filter and sort collection" className="space-y-3 border border-[var(--hairline)] bg-[var(--card)] p-4">
        <div className="grid gap-3 sm:grid-cols-3">
          <input
            type="search"
            value={queryParam}
            onChange={(e) => setParam('q', e.target.value)}
            placeholder="Search items, dishes, notes..."
            aria-label="Search collection"
            className="min-h-[42px] border border-[var(--hairline)] bg-[var(--paper)] px-3 py-1.5 text-sm sm:col-span-2"
          />

          <select
            value={sortParam}
            onChange={(e) => setParam('sort', e.target.value)}
            aria-label="Sort items"
            className="min-h-[42px] border border-[var(--hairline)] bg-[var(--paper)] px-3 py-1.5 text-sm"
          >
            <option value="recent">Sort: Most recent</option>
            <option value="verdict">Sort: Verdict (Go first)</option>
            <option value="price_asc">Sort: Price low–high</option>
            <option value="price_desc">Sort: Price high–low</option>
          </select>
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          {(['all', 'go', 'maybe', 'skip'] as const).map((v) => {
            const active = statusParam !== 'want_to_try' && verdictParam === v;
            return (
              <button
                key={v}
                type="button"
                onClick={() => {
                  const next = new URLSearchParams(searchParams.toString());
                  next.delete('status');
                  if (v === 'all') next.delete('verdict');
                  else next.set('verdict', v);
                  const qs = next.toString();
                  router.replace(qs ? `/c/${params.slug}?${qs}` : `/c/${params.slug}`);
                }}
                aria-pressed={active}
                className={`min-h-[36px] border px-2.5 py-1 font-label text-xs uppercase tracking-wider ${
                  active
                    ? 'border-[var(--ink)] bg-[var(--ink)] font-bold text-[var(--paper)]'
                    : 'border-[var(--hairline)] bg-[var(--paper)] text-[var(--muted-ink)]'
                }`}
              >
                {v === 'all' ? 'All' : v}
              </button>
            );
          })}

          <button
            type="button"
            onClick={() => {
              const next = new URLSearchParams(searchParams.toString());
              next.delete('verdict');
              if (statusParam === 'want_to_try') next.delete('status');
              else next.set('status', 'want_to_try');
              const qs = next.toString();
              router.replace(qs ? `/c/${params.slug}?${qs}` : `/c/${params.slug}`);
            }}
            aria-pressed={statusParam === 'want_to_try'}
            className={`min-h-[36px] border px-2.5 py-1 font-label text-xs uppercase tracking-wider ${
              statusParam === 'want_to_try'
                ? 'border-[var(--ink)] bg-[var(--ink)] font-bold text-[var(--paper)]'
                : 'border-dashed border-[var(--hairline)] bg-[var(--paper)] text-[var(--muted-ink)]'
            }`}
          >
            Want to try
          </button>

          {allTags.map((tag) => (
            <button
              key={tag}
              type="button"
              onClick={() => setParam('tag', tagParam === tag ? '' : tag)}
              aria-pressed={tagParam === tag}
              className={`min-h-[36px] border px-2 py-1 font-label text-xs ${
                tagParam === tag
                  ? 'border-[var(--ink)] bg-[var(--ink)] text-[var(--paper)]'
                  : 'border-[var(--hairline)] bg-[var(--paper)] text-[var(--muted-ink)]'
              }`}
            >
              #{tag}
            </button>
          ))}
        </div>
      </section>

      {filteredItems.length === 0 ? (
        <div className="border border-dashed border-[var(--hairline)] bg-[var(--card)] p-6">
          <p className="font-notes text-base text-[var(--muted-ink)]">
            No items in {collection.name} match the active filters.
          </p>
          <div className="mt-3 flex gap-2">
            <button
              type="button"
              onClick={() => router.replace(`/c/${params.slug}`)}
              className="min-h-[40px] border border-[var(--ink)] px-3 py-1.5 font-label text-xs uppercase"
            >
              Reset filters
            </button>
            <Link
              href={`/add?collection=${collection.slug}`}
              className="min-h-[40px] inline-flex items-center border border-[var(--hairline)] px-3 py-1.5 font-label text-xs uppercase"
            >
              + Add item
            </Link>
          </div>
        </div>
      ) : (
        <div className="grid gap-4 md:grid-cols-2">
          {filteredItems.map((item) => (
            <CategoryLabel
              key={item.id}
              item={item}
              labelKind={collection.labelKind}
              collectionName={collection.name}
              latestEntry={latestEntryByItem.get(item.id) ?? null}
              onPromoteWantToTry={(target) =>
                router.push(`/add?itemId=${target.id}&promote=true`)
              }
            />
          ))}
        </div>
      )}
    </div>
  );
}

export default function CollectionPage() {
  return (
    <Suspense fallback={<div className="h-40 animate-pulse border border-[var(--hairline)] bg-[var(--card)]" />}>
      <CollectionViewInner />
    </Suspense>
  );
}
