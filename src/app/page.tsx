'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useEffect, useState } from 'react';
import { CategoryLabel } from '@/components/CategoryLabel';
import { useNotebook } from '@/components/NotebookProvider';
import { FIELD_TYPES } from '@/lib/collections/templates';
import type { LabelKind } from '@/design/tokens';
import type {
  CollectionRecord,
  EntryRecord,
  FieldType,
  ItemRecord,
  Verdict,
} from '@/lib/schemas/notebook';

const LABEL_OPTIONS: Array<{ value: LabelKind; label: string }> = [
  { value: 'plain', label: 'Plain tag' },
  { value: 'receipt', label: 'Receipt' },
  { value: 'bottle', label: 'Bottle tag' },
  { value: 'ticket', label: 'Ticket stub' },
  { value: 'coaster', label: 'Coaster' },
];

export default function HomePage() {
  const router = useRouter();
  const { store, ready, revision, notifyChange } = useNotebook();

  const [collections, setCollections] = useState<CollectionRecord[]>([]);
  const [items, setItems] = useState<ItemRecord[]>([]);
  const [recentEntries, setRecentEntries] = useState<Array<{ entry: EntryRecord; item: ItemRecord }>>([]);
  const [checkIns, setCheckIns] = useState<Array<{ item: ItemRecord; milestone: '1_month' | '1_year' }>>([]);
  const [showNewCollection, setShowNewCollection] = useState(false);

  const [newColName, setNewColName] = useState('');
  const [newColLabel, setNewColLabel] = useState<LabelKind>('plain');
  const [draftFields, setDraftFields] = useState<
    Array<{ key: string; label: string; type: FieldType; optionsText: string }>
  >([]);
  const [colError, setColError] = useState('');

  useEffect(() => {
    if (!ready) return;
    let active = true;
    (async () => {
      const [cols, allItems, recent, dueCheckIns] = await Promise.all([
        store.listCollections(),
        store.listAllItems(),
        store.listRecentEntries(12),
        store.getPendingOwnershipCheckIns(),
      ]);
      if (!active) return;
      setCollections(cols);
      setItems(allItems);
      setRecentEntries(recent);
      setCheckIns(dueCheckIns);
    })();
    return () => {
      active = false;
    };
  }, [ready, revision, store]);

  const collectionById = new Map(collections.map((c) => [c.id, c]));
  const hasSampleData = items.some((i) => i.isSample);

  const handleClearSample = async () => {
    await store.clearSampleData();
    await store.updateSettings({ sampleDismissed: true });
    notifyChange();
  };

  const handleQuickOwnershipVerdict = async (
    item: ItemRecord,
    milestone: '1_month' | '1_year',
    verdict: Verdict,
  ) => {
    await store.addEntry({
      itemId: item.id,
      verdict,
      reason: `${milestone === '1_year' ? '1-year' : '1-month'} check-in`,
    });
    await store.updateItem(item.id, {
      attributes: { ...item.attributes, checkInDismissedMilestone: milestone },
    });
    notifyChange();
  };

  const handleCreateCollection = async (e: React.FormEvent) => {
    e.preventDefault();
    setColError('');
    try {
      const fields = draftFields
        .filter((f) => f.label.trim())
        .map((f) => ({
          key: f.label
            .trim()
            .toLowerCase()
            .replace(/[^a-z0-9]+/g, '_'),
          label: f.label.trim(),
          type: f.type,
          options:
            f.type === 'choice'
              ? f.optionsText
                  .split(',')
                  .map((s) => s.trim())
                  .filter(Boolean)
              : undefined,
        }));
      const created = await store.createCustomCollection({
        name: newColName,
        labelKind: newColLabel,
        fields,
      });
      setNewColName('');
      setDraftFields([]);
      setShowNewCollection(false);
      notifyChange();
      router.push(`/c/${created.slug}`);
    } catch (err) {
      setColError(err instanceof Error ? err.message : 'Could not create collection.');
    }
  };

  return (
    <div className="space-y-8">
      <section className="flex flex-col gap-4 border-b border-dashed border-[var(--hairline)] pb-6 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="font-label text-2xl font-bold tracking-tight sm:text-3xl">
            Pocket Ledger
          </h1>
          <p className="mt-1.5 max-w-xl font-notes text-base text-[var(--muted-ink)]">
            Record what you tried, keep the dishes worth repeating, and answer a friend in ten seconds.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Link
            href="/add"
            className="min-h-[44px] inline-flex items-center border-2 border-[var(--ink)] bg-[var(--ink)] px-4 py-2 font-label text-xs font-bold uppercase tracking-wider text-[var(--paper)]"
          >
            + Log Entry
          </Link>
          <Link
            href="/parse"
            className="min-h-[44px] inline-flex items-center border border-[var(--ink)] bg-[var(--card)] px-3.5 py-2 font-label text-xs uppercase tracking-wider text-[var(--ink)] hover:bg-[var(--ink)] hover:text-[var(--paper)]"
          >
            Paste Note
          </Link>
          <Link
            href="/answer"
            className="min-h-[44px] inline-flex items-center border border-[var(--verdict-go)] bg-[var(--card)] px-3.5 py-2 font-label text-xs font-bold uppercase tracking-wider text-[var(--verdict-go)] hover:bg-[var(--verdict-go)] hover:text-[var(--paper)]"
          >
            Answer Mode
          </Link>
        </div>
      </section>

      {checkIns.length > 0 ? (
        <section
          aria-label="Ownership follow-up checks"
          className="space-y-3 border border-[var(--hairline)] bg-[var(--card)] p-4"
        >
          <h2 className="font-label text-sm font-bold uppercase tracking-wider">
            Still happy with it?
          </h2>
          <div className="space-y-2">
            {checkIns.map(({ item, milestone }) => (
              <div
                key={item.id}
                className="flex flex-wrap items-center justify-between gap-3 border-t border-dashed border-[var(--hairline)] pt-2.5"
              >
                <div>
                  <Link href={`/item/${item.id}`} className="font-label font-bold hover:underline">
                    {item.name}
                  </Link>
                  <span className="ml-2 font-label text-xs text-[var(--muted-ink)]">
                    ({milestone === '1_year' ? '1 year check' : '1 month check'})
                  </span>
                </div>
                <div className="flex flex-wrap items-center gap-1.5">
                  {(['go', 'maybe', 'skip'] as const).map((v) => (
                    <button
                      key={v}
                      type="button"
                      onClick={() => handleQuickOwnershipVerdict(item, milestone, v)}
                      className="min-h-[36px] border border-[var(--hairline)] px-2.5 py-1 font-label text-xs uppercase hover:border-[var(--ink)]"
                    >
                      {v}
                    </button>
                  ))}
                </div>
              </div>
            ))}
          </div>
        </section>
      ) : null}

      {hasSampleData ? (
        <div className="flex flex-wrap items-center justify-between gap-3 border border-dashed border-[var(--hairline)] bg-[var(--card)] px-4 py-3 text-sm">
          <p className="font-notes text-[var(--muted-ink)]">
            Sample notebook loaded so you can explore every label. Clear sample entries anytime without touching your own notes.
          </p>
          <button
            type="button"
            onClick={handleClearSample}
            className="min-h-[38px] border border-[var(--ink)] px-3 py-1 font-label text-xs uppercase tracking-wider hover:bg-[var(--ink)] hover:text-[var(--paper)]"
          >
            Clear sample data
          </button>
        </div>
      ) : null}

      <section aria-labelledby="collections-heading">
        <div className="mb-4 flex items-center justify-between gap-3">
          <h2 id="collections-heading" className="font-label text-lg font-bold tracking-tight">
            Collections
          </h2>
          <button
            type="button"
            onClick={() => setShowNewCollection((v) => !v)}
            className="min-h-[40px] border border-[var(--hairline)] bg-[var(--card)] px-3 py-1.5 font-label text-xs uppercase tracking-wider hover:border-[var(--ink)]"
          >
            {showNewCollection ? 'Close' : '+ New Collection'}
          </button>
        </div>

        {showNewCollection ? (
          <form
            onSubmit={handleCreateCollection}
            className="mb-5 space-y-4 border border-[var(--ink)] bg-[var(--card)] p-4"
          >
            <div className="grid gap-3 sm:grid-cols-2">
              <label className="block space-y-1">
                <span className="font-label text-xs uppercase tracking-wider text-[var(--muted-ink)]">
                  Collection Name
                </span>
                <input
                  type="text"
                  required
                  value={newColName}
                  onChange={(e) => setNewColName(e.target.value)}
                  placeholder="e.g. Board Games, Bakeries"
                  className="min-h-[44px] w-full border border-[var(--hairline)] bg-[var(--paper)] px-3 py-2 text-sm"
                />
              </label>

              <label className="block space-y-1">
                <span className="font-label text-xs uppercase tracking-wider text-[var(--muted-ink)]">
                  Label Style
                </span>
                <select
                  value={newColLabel}
                  onChange={(e) => setNewColLabel(e.target.value as LabelKind)}
                  className="min-h-[44px] w-full border border-[var(--hairline)] bg-[var(--paper)] px-3 py-2 text-sm"
                >
                  {LABEL_OPTIONS.map((opt) => (
                    <option key={opt.value} value={opt.value}>
                      {opt.label}
                    </option>
                  ))}
                </select>
              </label>
            </div>

            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <span className="font-label text-xs uppercase tracking-wider text-[var(--muted-ink)]">
                  Custom Fields (optional)
                </span>
                <button
                  type="button"
                  onClick={() =>
                    setDraftFields((prev) => [
                      ...prev,
                      { key: '', label: '', type: 'text', optionsText: '' },
                    ])
                  }
                  className="min-h-[36px] border border-[var(--hairline)] px-2.5 py-1 font-label text-xs uppercase"
                >
                  + Add Field
                </button>
              </div>

              {draftFields.map((field, idx) => (
                <div key={idx} className="grid gap-2 sm:grid-cols-3">
                  <input
                    type="text"
                    placeholder="Field name"
                    value={field.label}
                    onChange={(e) =>
                      setDraftFields((prev) =>
                        prev.map((f, i) => (i === idx ? { ...f, label: e.target.value } : f)),
                      )
                    }
                    className="min-h-[40px] border border-[var(--hairline)] bg-[var(--paper)] px-2.5 py-1.5 text-sm"
                  />
                  <select
                    value={field.type}
                    onChange={(e) =>
                      setDraftFields((prev) =>
                        prev.map((f, i) =>
                          i === idx ? { ...f, type: e.target.value as FieldType } : f,
                        ),
                      )
                    }
                    className="min-h-[40px] border border-[var(--hairline)] bg-[var(--paper)] px-2.5 py-1.5 text-sm"
                  >
                    {FIELD_TYPES.map((t) => (
                      <option key={t} value={t}>
                        {t}
                      </option>
                    ))}
                  </select>
                  {field.type === 'choice' ? (
                    <input
                      type="text"
                      placeholder="Options (comma separated)"
                      value={field.optionsText}
                      onChange={(e) =>
                        setDraftFields((prev) =>
                          prev.map((f, i) =>
                            i === idx ? { ...f, optionsText: e.target.value } : f,
                          ),
                        )
                      }
                      className="min-h-[40px] border border-[var(--hairline)] bg-[var(--paper)] px-2.5 py-1.5 text-sm"
                    />
                  ) : (
                    <button
                      type="button"
                      onClick={() =>
                        setDraftFields((prev) => prev.filter((_, i) => i !== idx))
                      }
                      className="min-h-[40px] border border-[var(--hairline)] px-2.5 text-xs font-label uppercase text-[var(--muted-ink)]"
                    >
                      Remove
                    </button>
                  )}
                </div>
              ))}
            </div>

            {colError ? (
              <p role="alert" className="font-label text-xs text-[var(--verdict-skip)]">
                {colError}
              </p>
            ) : null}

            <button
              type="submit"
              className="min-h-[44px] border-2 border-[var(--ink)] bg-[var(--ink)] px-4 py-2 font-label text-xs font-bold uppercase tracking-wider text-[var(--paper)]"
            >
              Create Collection
            </button>
          </form>
        ) : null}

        {!ready ? (
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {[1, 2, 3].map((n) => (
              <div
                key={n}
                className="h-24 animate-pulse border border-[var(--hairline)] bg-[var(--card)]"
              />
            ))}
          </div>
        ) : (
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {collections.map((col) => {
              const colItems = items.filter((i) => i.collectionId === col.id);
              const triedCount = colItems.filter((i) => i.status === 'tried').length;
              const wantCount = colItems.filter((i) => i.status === 'want_to_try').length;
              return (
                <Link
                  key={col.id}
                  href={`/c/${col.slug}`}
                  className="flex flex-col justify-between border border-[var(--hairline)] bg-[var(--card)] p-4 hover:border-[var(--ink)]"
                >
                  <div className="flex items-start justify-between gap-2">
                    <span className="font-label text-base font-bold">{col.name}</span>
                    <span className="font-label text-[11px] uppercase tracking-wider text-[var(--muted-ink)]">
                      {col.labelKind}
                    </span>
                  </div>
                  <div className="mt-3 flex items-center gap-3 font-label text-xs tabular-nums text-[var(--muted-ink)]">
                    <span>{triedCount} tried</span>
                    {wantCount > 0 ? <span>· {wantCount} want to try</span> : null}
                  </div>
                </Link>
              );
            })}
          </div>
        )}
      </section>

      <section aria-labelledby="recent-heading">
        <div className="mb-4 flex items-center justify-between">
          <h2 id="recent-heading" className="font-label text-lg font-bold tracking-tight">
            Recent Entries
          </h2>
          <Link
            href="/answer"
            className="font-label text-xs uppercase tracking-wider text-[var(--muted-ink)] underline-offset-4 hover:text-[var(--ink)] hover:underline"
          >
            Search dishes & picks →
          </Link>
        </div>

        {ready && recentEntries.length === 0 ? (
          <div className="border border-dashed border-[var(--hairline)] bg-[var(--card)] p-6">
            <p className="font-notes text-base text-[var(--muted-ink)]">
              No entries yet. Log something you tried or paste a quick note to get started.
            </p>
            <div className="mt-3 flex gap-2">
              <Link
                href="/add"
                className="min-h-[40px] inline-flex items-center border border-[var(--ink)] px-3 py-1.5 font-label text-xs uppercase"
              >
                + Log Entry
              </Link>
              <Link
                href="/parse"
                className="min-h-[40px] inline-flex items-center border border-[var(--hairline)] px-3 py-1.5 font-label text-xs uppercase"
              >
                Paste Note
              </Link>
            </div>
          </div>
        ) : (
          <div className="grid gap-4 md:grid-cols-2">
            {recentEntries.map(({ entry, item }) => {
              const col = collectionById.get(item.collectionId);
              return (
                <CategoryLabel
                  key={entry.id}
                  item={item}
                  labelKind={col?.labelKind ?? 'plain'}
                  collectionName={col?.name ?? 'Collection'}
                  latestEntry={entry}
                />
              );
            })}
          </div>
        )}
      </section>
    </div>
  );
}
