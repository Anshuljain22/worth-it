'use client';

/* eslint-disable @next/next/no-img-element */
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { Suspense, useEffect, useMemo, useState } from 'react';
import { DishVerdictRow, type DraftSubItem } from '@/components/DishVerdictRow';
import { useNotebook } from '@/components/NotebookProvider';
import { VerdictStamp } from '@/components/VerdictStamp';
import { compressPhotoFile, MAX_PHOTOS_PER_ENTRY } from '@/lib/media/photos';
import {
  createId,
  type CollectionRecord,
  type ItemRecord,
  type PhotoRecord,
  type Verdict,
} from '@/lib/schemas/notebook';

const RECENT_TAGS_KEY = 'worth-it:recent-tags';
const LAST_COLLECTION_KEY = 'worth-it:last-collection';
const LAST_AREA_KEY = 'worth-it:last-area';

function AddEntryInner() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const { store, ready, settings, notifyChange } = useNotebook();

  const itemIdParam = searchParams.get('itemId') ?? '';
  const collectionSlugParam = searchParams.get('collection') ?? '';
  const isPromote = searchParams.get('promote') === 'true';
  const prefillNotes = searchParams.get('prefillNotes') ?? '';

  const [collections, setCollections] = useState<CollectionRecord[]>([]);
  const [selectedCollectionId, setSelectedCollectionId] = useState('');
  const [existingItem, setExistingItem] = useState<ItemRecord | null>(null);
  const [matchedItems, setMatchedItems] = useState<ItemRecord[]>([]);

  const [mode, setMode] = useState<'tried' | 'want_to_try'>('tried');
  const [name, setName] = useState('');
  const [area, setArea] = useState('');
  const [verdict, setVerdict] = useState<Verdict>('go');
  const [reason, setReason] = useState('');
  const [score, setScore] = useState<string>('');
  const [visitedDate, setVisitedDate] = useState('');
  const [priceAmount, setPriceAmount] = useState('');
  const [priceCoverage, setPriceCoverage] = useState('for two');
  const [whoWith, setWhoWith] = useState('');
  const [notes, setNotes] = useState(prefillNotes);
  const [tagsText, setTagsText] = useState('');
  const [recentTags, setRecentTags] = useState<string[]>(['family', 'date-night', 'quick-bite']);
  const [recommendedBy, setRecommendedBy] = useState('');
  const [recommendedNote, setRecommendedNote] = useState('');
  const [dishes, setDishes] = useState<DraftSubItem[]>([]);
  const [photos, setPhotos] = useState<PhotoRecord[]>([]);
  const [attributes, setAttributes] = useState<Record<string, unknown>>({});

  const [showMore, setShowMore] = useState(Boolean(prefillNotes));
  const [saving, setSaving] = useState(false);
  const [savedStamp, setSavedStamp] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (!ready) return;
    let active = true;
    (async () => {
      const cols = await store.listCollections();
      if (!active) return;
      setCollections(cols);
      setVisitedDate((prev) => prev || new Date().toISOString().slice(0, 10));

      if (itemIdParam) {
        const found = await store.getItem(itemIdParam);
        if (found && active) {
          setExistingItem(found);
          setSelectedCollectionId(found.collectionId);
          setName(found.name);
          setArea(found.area);
          setAttributes(found.attributes);
          setTagsText(found.tags.join(', '));
          setMode('tried');
          if (isPromote || found.status === 'want_to_try') {
            setShowMore(false);
          }
          return;
        }
      }

      const bySlug = cols.find((c) => c.slug === collectionSlugParam);
      const lastColId =
        typeof window !== 'undefined' ? window.localStorage.getItem(LAST_COLLECTION_KEY) : null;
      const defaultCol =
        bySlug ?? cols.find((c) => c.id === lastColId) ?? cols[0];
      if (defaultCol) setSelectedCollectionId(defaultCol.id);

      const savedArea =
        (typeof window !== 'undefined' ? window.localStorage.getItem(LAST_AREA_KEY) : '') ||
        settings.defaultArea;
      if (savedArea) setArea(savedArea);

      if (typeof window !== 'undefined') {
        try {
          const storedTags = JSON.parse(window.localStorage.getItem(RECENT_TAGS_KEY) ?? '[]');
          if (Array.isArray(storedTags) && storedTags.length > 0) {
            setRecentTags(storedTags);
          }
        } catch {
          // ignore malformed localStorage
        }
      }
    })();
    return () => {
      active = false;
    };
  }, [collectionSlugParam, isPromote, itemIdParam, ready, settings.defaultArea, store]);

  // Duplicate check when adding a new item
  const canSearchMatches = ready && !existingItem && Boolean(selectedCollectionId) && Boolean(name.trim());
  useEffect(() => {
    if (!canSearchMatches) return;
    let active = true;
    const timer = setTimeout(async () => {
      const matches = await store.findMatchingItems(selectedCollectionId, name);
      if (active) setMatchedItems(matches.slice(0, 3));
    }, 150);
    return () => {
      active = false;
      clearTimeout(timer);
    };
  }, [canSearchMatches, name, selectedCollectionId, store]);

  const visibleMatchedItems = canSearchMatches ? matchedItems : [];

  const selectedCollection = useMemo(
    () => collections.find((c) => c.id === selectedCollectionId) ?? null,
    [collections, selectedCollectionId],
  );

  const handlePhotoUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    setError('');
    const files = Array.from(e.target.files ?? []);
    if (files.length === 0) return;

    const remaining = MAX_PHOTOS_PER_ENTRY - photos.length;
    if (remaining <= 0) {
      setError(`Maximum ${MAX_PHOTOS_PER_ENTRY} photos per entry.`);
      return;
    }

    try {
      const compressed = await Promise.all(files.slice(0, remaining).map(compressPhotoFile));
      setPhotos((prev) => [...prev, ...compressed]);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to process photo.');
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');

    if (!selectedCollectionId) {
      setError('Pick a collection first.');
      return;
    }
    if (!name.trim()) {
      setError('Item name is required.');
      return;
    }

    setSaving(true);
    try {
      const tags = tagsText
        .split(',')
        .map((t) => t.trim())
        .filter(Boolean);

      if (typeof window !== 'undefined') {
        window.localStorage.setItem(LAST_COLLECTION_KEY, selectedCollectionId);
        if (area.trim()) window.localStorage.setItem(LAST_AREA_KEY, area.trim());
        if (tags.length > 0) {
          const merged = Array.from(new Set([...tags, ...recentTags])).slice(0, 8);
          window.localStorage.setItem(RECENT_TAGS_KEY, JSON.stringify(merged));
        }
      }

      if (mode === 'want_to_try' && !existingItem) {
        const created = await store.createWantToTryItem({
          collectionId: selectedCollectionId,
          name: name.trim(),
          area: area.trim(),
          recommendedBy: recommendedBy.trim(),
          recommendedNote: recommendedNote.trim(),
          attributes,
          tags,
        });
        notifyChange();
        router.push(`/item/${created.id}`);
        return;
      }

      const numericPrice = priceAmount.trim() ? Number(priceAmount) : null;
      const entryPayload = {
        visitedAt: new Date(`${visitedDate}T12:00:00.000Z`).toISOString(),
        verdict,
        reason: reason.trim(),
        score: score.trim() ? Number(score) : null,
        pricePaid:
          numericPrice !== null && !Number.isNaN(numericPrice)
            ? {
                amount: numericPrice,
                currency: settings.currency || 'INR',
                coverage: priceCoverage.trim(),
              }
            : null,
        whoWith: whoWith.trim(),
        notes: notes.trim(),
        subItems: dishes
          .filter((d) => d.name.trim())
          .map((d) => ({
            id: d.id,
            name: d.name.trim(),
            verdict: d.verdict,
            note: d.note.trim(),
          })),
        photos,
        tags,
      };

      let targetItemId = existingItem?.id ?? '';
      if (existingItem) {
        if (existingItem.status === 'want_to_try') {
          const promoted = await store.promoteWantToTryItem(existingItem.id, entryPayload);
          targetItemId = promoted.item.id;
        } else {
          await store.addEntry({ itemId: existingItem.id, ...entryPayload });
        }
      } else {
        const created = await store.createTriedItemWithEntry({
          collectionId: selectedCollectionId,
          name: name.trim(),
          area: area.trim(),
          attributes,
          tags,
          entry: entryPayload,
        });
        targetItemId = created.item.id;
      }

      setSavedStamp(true);
      notifyChange();
      setTimeout(() => {
        router.push(`/item/${targetItemId}`);
      }, 240);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not save entry.');
      setSaving(false);
    }
  };

  return (
    <div className="mx-auto max-w-2xl space-y-6">
      <div className="flex items-end justify-between border-b border-dashed border-[var(--hairline)] pb-4">
        <div>
          <h1 className="font-label text-2xl font-bold tracking-tight">
            {existingItem ? `Log Visit · ${existingItem.name}` : 'Log Entry'}
          </h1>
          <p className="mt-1 font-notes text-sm text-[var(--muted-ink)]">
            Only item name and verdict are required—everything else is optional.
          </p>
        </div>

        <Link
          href="/parse"
          className="font-label text-xs uppercase tracking-wider text-[var(--muted-ink)] hover:text-[var(--ink)] hover:underline"
        >
          Paste messy note →
        </Link>
      </div>

      <form onSubmit={handleSubmit} className="space-y-5 border border-[var(--hairline)] bg-[var(--card)] p-5">
        {!existingItem ? (
          <div className="grid gap-3 sm:grid-cols-2">
            <label className="block space-y-1">
              <span className="font-label text-xs uppercase tracking-wider text-[var(--muted-ink)]">
                Collection
              </span>
              <select
                value={selectedCollectionId}
                onChange={(e) => setSelectedCollectionId(e.target.value)}
                className="min-h-[44px] w-full border border-[var(--hairline)] bg-[var(--paper)] px-3 py-2 text-sm"
              >
                {collections.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name}
                  </option>
                ))}
              </select>
            </label>

            <div className="space-y-1">
              <span className="block font-label text-xs uppercase tracking-wider text-[var(--muted-ink)]">
                Entry Type
              </span>
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => setMode('tried')}
                  aria-pressed={mode === 'tried'}
                  className={`min-h-[44px] border px-3 font-label text-xs uppercase tracking-wider ${
                    mode === 'tried'
                      ? 'border-[var(--ink)] bg-[var(--ink)] font-bold text-[var(--paper)]'
                      : 'border-[var(--hairline)] bg-[var(--paper)] text-[var(--muted-ink)]'
                  }`}
                >
                  Tried it
                </button>
                <button
                  type="button"
                  onClick={() => setMode('want_to_try')}
                  aria-pressed={mode === 'want_to_try'}
                  className={`min-h-[44px] border px-3 font-label text-xs uppercase tracking-wider ${
                    mode === 'want_to_try'
                      ? 'border-[var(--ink)] bg-[var(--ink)] font-bold text-[var(--paper)]'
                      : 'border-[var(--hairline)] bg-[var(--paper)] text-[var(--muted-ink)]'
                  }`}
                >
                  Want to try
                </button>
              </div>
            </div>
          </div>
        ) : null}

        <label className="block space-y-1">
          <span className="font-label text-xs uppercase tracking-wider text-[var(--muted-ink)]">
            Item Name *
          </span>
          <input
            type="text"
            required
            disabled={Boolean(existingItem)}
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="e.g. Zaika Kitchen, Dior Sauvage"
            className="min-h-[46px] w-full border border-[var(--hairline)] bg-[var(--paper)] px-3 py-2 text-base"
          />
        </label>

        {visibleMatchedItems.length > 0 && !existingItem ? (
          <div className="border border-[var(--verdict-maybe)] bg-[var(--paper)] p-3 text-sm">
            <p className="font-label text-xs font-bold uppercase tracking-wider text-[var(--verdict-maybe)]">
              Possible match in {selectedCollection?.name}
            </p>
            <div className="mt-2 flex flex-wrap gap-2">
              {visibleMatchedItems.map((m) => (
                <button
                  key={m.id}
                  type="button"
                  onClick={() => {
                    setExistingItem(m);
                    setName(m.name);
                    setArea(m.area);
                    setMode('tried');
                    setMatchedItems([]);
                  }}
                  className="min-h-[36px] border border-[var(--ink)] bg-[var(--card)] px-2.5 py-1 font-label text-xs hover:bg-[var(--ink)] hover:text-[var(--paper)]"
                >
                  Log visit to &ldquo;{m.name}&rdquo;{m.area ? ` (${m.area})` : ''}
                </button>
              ))}
            </div>
          </div>
        ) : null}

        {mode === 'want_to_try' && !existingItem ? (
          <div className="grid gap-3 sm:grid-cols-2">
            <label className="block space-y-1">
              <span className="font-label text-xs uppercase tracking-wider text-[var(--muted-ink)]">
                Recommended By
              </span>
              <input
                type="text"
                value={recommendedBy}
                onChange={(e) => setRecommendedBy(e.target.value)}
                placeholder="Friend's name"
                className="min-h-[44px] w-full border border-[var(--hairline)] bg-[var(--paper)] px-3 py-2 text-sm"
              />
            </label>
            <label className="block space-y-1">
              <span className="font-label text-xs uppercase tracking-wider text-[var(--muted-ink)]">
                Area
              </span>
              <input
                type="text"
                value={area}
                onChange={(e) => setArea(e.target.value)}
                placeholder="Neighborhood or city"
                className="min-h-[44px] w-full border border-[var(--hairline)] bg-[var(--paper)] px-3 py-2 text-sm"
              />
            </label>
            <label className="block space-y-1 sm:col-span-2">
              <span className="font-label text-xs uppercase tracking-wider text-[var(--muted-ink)]">
                Why try it?
              </span>
              <input
                type="text"
                value={recommendedNote}
                onChange={(e) => setRecommendedNote(e.target.value)}
                placeholder="e.g. Go before 9am for ghee roast"
                className="min-h-[44px] w-full border border-[var(--hairline)] bg-[var(--paper)] px-3 py-2 text-sm"
              />
            </label>
          </div>
        ) : (
          <>
            <div className="space-y-2">
              <span className="block font-label text-xs uppercase tracking-wider text-[var(--muted-ink)]">
                Verdict *
              </span>
              <div className="grid grid-cols-3 gap-2">
                {(['go', 'maybe', 'skip'] as const).map((v) => {
                  const active = verdict === v;
                  return (
                    <button
                      key={v}
                      type="button"
                      onClick={() => setVerdict(v)}
                      aria-pressed={active}
                      className={`min-h-[48px] flex items-center justify-center border p-2 ${
                        active
                          ? 'border-2 border-[var(--ink)] bg-[var(--paper)]'
                          : 'border-[var(--hairline)] bg-[var(--paper)] opacity-75 hover:opacity-100'
                      }`}
                    >
                      <VerdictStamp verdict={v} compact animate={savedStamp && active} />
                    </button>
                  );
                })}
              </div>
            </div>

            <label className="block space-y-1">
              <span className="font-label text-xs uppercase tracking-wider text-[var(--muted-ink)]">
                One-line Reason
              </span>
              <input
                type="text"
                value={reason}
                onChange={(e) => setReason(e.target.value)}
                placeholder="e.g. Smoky butter chicken, skip the naan"
                className="min-h-[44px] w-full border border-[var(--hairline)] bg-[var(--paper)] px-3 py-2 text-sm"
              />
            </label>

            <div className="flex items-center justify-between border-t border-dashed border-[var(--hairline)] pt-3">
              <button
                type="button"
                onClick={() => setShowMore((v) => !v)}
                className="min-h-[40px] font-label text-xs uppercase tracking-wider text-[var(--ink)] underline-offset-4 hover:underline"
              >
                {showMore
                  ? 'Hide extra details'
                  : '+ Add dishes, price, tags, or photos'}
              </button>
            </div>

            {showMore ? (
              <div className="space-y-4 border-t border-dashed border-[var(--hairline)] pt-4">
                <div className="grid gap-3 sm:grid-cols-3">
                  <label className="block space-y-1">
                    <span className="font-label text-xs uppercase text-[var(--muted-ink)]">
                      Visit Date
                    </span>
                    <input
                      type="date"
                      value={visitedDate}
                      onChange={(e) => setVisitedDate(e.target.value)}
                      className="min-h-[42px] w-full border border-[var(--hairline)] bg-[var(--paper)] px-2.5 py-1.5 text-sm"
                    />
                  </label>
                  <label className="block space-y-1">
                    <span className="font-label text-xs uppercase text-[var(--muted-ink)]">
                      Price ({settings.currency})
                    </span>
                    <input
                      type="number"
                      min="0"
                      value={priceAmount}
                      onChange={(e) => setPriceAmount(e.target.value)}
                      placeholder="600"
                      className="min-h-[42px] w-full border border-[var(--hairline)] bg-[var(--paper)] px-2.5 py-1.5 text-sm tabular-nums"
                    />
                  </label>
                  <label className="block space-y-1">
                    <span className="font-label text-xs uppercase text-[var(--muted-ink)]">
                      Covers
                    </span>
                    <input
                      type="text"
                      value={priceCoverage}
                      onChange={(e) => setPriceCoverage(e.target.value)}
                      placeholder="for two"
                      className="min-h-[42px] w-full border border-[var(--hairline)] bg-[var(--paper)] px-2.5 py-1.5 text-sm"
                    />
                  </label>
                </div>

                <div className="grid gap-3 sm:grid-cols-3">
                  <label className="block space-y-1">
                    <span className="font-label text-xs uppercase text-[var(--muted-ink)]">
                      Area
                    </span>
                    <input
                      type="text"
                      value={area}
                      onChange={(e) => setArea(e.target.value)}
                      placeholder="Indiranagar"
                      className="min-h-[42px] w-full border border-[var(--hairline)] bg-[var(--paper)] px-2.5 py-1.5 text-sm"
                    />
                  </label>
                  <label className="block space-y-1">
                    <span className="font-label text-xs uppercase text-[var(--muted-ink)]">
                      Who with
                    </span>
                    <input
                      type="text"
                      value={whoWith}
                      onChange={(e) => setWhoWith(e.target.value)}
                      placeholder="Family"
                      className="min-h-[42px] w-full border border-[var(--hairline)] bg-[var(--paper)] px-2.5 py-1.5 text-sm"
                    />
                  </label>
                  <label className="block space-y-1">
                    <span className="font-label text-xs uppercase text-[var(--muted-ink)]">
                      Score (1–10)
                    </span>
                    <input
                      type="number"
                      min="1"
                      max="10"
                      value={score}
                      onChange={(e) => setScore(e.target.value)}
                      placeholder="Optional"
                      className="min-h-[42px] w-full border border-[var(--hairline)] bg-[var(--paper)] px-2.5 py-1.5 text-sm tabular-nums"
                    />
                  </label>
                </div>

                <div className="space-y-2">
                  <div className="flex items-center justify-between">
                    <span className="font-label text-xs uppercase text-[var(--muted-ink)]">
                      Dishes / Sub-items
                    </span>
                    <button
                      type="button"
                      onClick={() =>
                        setDishes((prev) => [
                          ...prev,
                          { id: createId(), name: '', verdict: 'order_again', note: '' },
                        ])
                      }
                      className="min-h-[36px] border border-[var(--hairline)] px-2.5 py-1 font-label text-xs uppercase"
                    >
                      + Add Dish
                    </button>
                  </div>
                  {dishes.map((dish, idx) => (
                    <DishVerdictRow
                      key={dish.id}
                      dish={dish}
                      onChange={(next) =>
                        setDishes((prev) => prev.map((d, i) => (i === idx ? next : d)))
                      }
                      onRemove={() =>
                        setDishes((prev) => prev.filter((_, i) => i !== idx))
                      }
                    />
                  ))}
                </div>

                <div className="space-y-1.5">
                  <label className="block space-y-1">
                    <span className="font-label text-xs uppercase text-[var(--muted-ink)]">
                      Tags (comma separated)
                    </span>
                    <input
                      type="text"
                      value={tagsText}
                      onChange={(e) => setTagsText(e.target.value)}
                      placeholder="family, date-night, quick-bite"
                      className="min-h-[42px] w-full border border-[var(--hairline)] bg-[var(--paper)] px-2.5 py-1.5 text-sm"
                    />
                  </label>
                  <div className="flex flex-wrap gap-1.5">
                    {recentTags.map((tag) => (
                      <button
                        key={tag}
                        type="button"
                        onClick={() => {
                          const current = tagsText
                            .split(',')
                            .map((s) => s.trim())
                            .filter(Boolean);
                          if (!current.includes(tag)) {
                            setTagsText([...current, tag].join(', '));
                          }
                        }}
                        className="border border-[var(--hairline)] px-2 py-0.5 font-label text-xs text-[var(--muted-ink)] hover:border-[var(--ink)]"
                      >
                        + #{tag}
                      </button>
                    ))}
                  </div>
                </div>

                <label className="block space-y-1">
                  <span className="font-label text-xs uppercase text-[var(--muted-ink)]">
                    Notes
                  </span>
                  <textarea
                    rows={3}
                    value={notes}
                    onChange={(e) => setNotes(e.target.value)}
                    placeholder="Extra details for future visits..."
                    className="w-full border border-[var(--hairline)] bg-[var(--paper)] p-2.5 text-sm"
                  />
                </label>

                <div className="space-y-2">
                  <span className="block font-label text-xs uppercase text-[var(--muted-ink)]">
                    Photos (compressed, location removed, max {MAX_PHOTOS_PER_ENTRY})
                  </span>
                  <input
                    type="file"
                    accept="image/*"
                    multiple
                    onChange={handlePhotoUpload}
                    className="block text-xs text-[var(--muted-ink)]"
                  />
                  {photos.length > 0 ? (
                    <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
                      {photos.map((photo) => (
                        <div key={photo.id} className="relative border border-[var(--hairline)]">
                          <img
                            src={photo.dataUrl}
                            alt="Uploaded preview"
                            className="h-24 w-full object-cover"
                          />
                          <button
                            type="button"
                            onClick={() =>
                              setPhotos((prev) => prev.filter((p) => p.id !== photo.id))
                            }
                            className="w-full bg-[var(--card)] py-1 font-label text-[11px] uppercase text-[var(--verdict-skip)]"
                          >
                            Remove
                          </button>
                        </div>
                      ))}
                    </div>
                  ) : null}
                </div>
              </div>
            ) : null}
          </>
        )}

        {error ? (
          <p role="alert" className="font-label text-xs text-[var(--verdict-skip)]">
            {error}
          </p>
        ) : null}

        <button
          type="submit"
          disabled={saving}
          className="min-h-[48px] w-full border-2 border-[var(--ink)] bg-[var(--ink)] px-5 py-2.5 font-label text-sm font-bold uppercase tracking-wider text-[var(--paper)] disabled:opacity-50"
        >
          {saving ? 'Stamping...' : mode === 'want_to_try' && !existingItem ? 'Save to Want to Try' : 'Stamp Verdict'}
        </button>
      </form>
    </div>
  );
}

export default function AddEntryPage() {
  return (
    <Suspense fallback={<div className="h-64 animate-pulse border border-[var(--hairline)] bg-[var(--card)]" />}>
      <AddEntryInner />
    </Suspense>
  );
}
