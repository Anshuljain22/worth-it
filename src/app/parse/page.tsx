'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useEffect, useRef, useState } from 'react';
import { useNotebook } from '@/components/NotebookProvider';
import type { ParsedEntry, ParsedNoteResponse } from '@/lib/parser/schema';
import type { CollectionRecord, DishVerdict, ItemRecord, Verdict } from '@/lib/schemas/notebook';

declare global {
  interface Window {
    turnstile?: {
      render: (
        el: HTMLElement,
        options: {
          sitekey: string;
          callback: (token: string) => void;
          'expired-callback'?: () => void;
        },
      ) => string;
      reset: (id?: string) => void;
    };
  }
}

function getDeviceToken(): string {
  if (typeof window === 'undefined') return 'anon';
  const key = 'worth-it:device-token';
  let token = window.localStorage.getItem(key);
  if (!token) {
    token = crypto.randomUUID();
    window.localStorage.setItem(key, token);
  }
  return token;
}

export default function ParseNotePage() {
  const router = useRouter();
  const { store, ready, settings, notifyChange } = useNotebook();

  const [note, setNote] = useState('');
  const [collections, setCollections] = useState<CollectionRecord[]>([]);
  const [parsedEntries, setParsedEntries] = useState<ParsedEntry[] | null>(null);
  const [matchesByIdx, setMatchesByIdx] = useState<Record<number, ItemRecord[]>>({});
  const [chosenExistingIdByIdx, setChosenExistingIdByIdx] = useState<Record<number, string>>({});

  const [parsing, setParsing] = useState(false);
  const [saving, setSaving] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [turnstileToken, setTurnstileToken] = useState('');
  const turnstileRef = useRef<HTMLDivElement | null>(null);

  const siteKey = process.env.NEXT_PUBLIC_TURNSTILE_SITE_KEY ?? '';

  useEffect(() => {
    if (!ready) return;
    store.listCollections().then(setCollections);
  }, [ready, store]);

  useEffect(() => {
    if (!siteKey || !turnstileRef.current || typeof document === 'undefined') return;

    const renderWidget = () => {
      if (window.turnstile && turnstileRef.current) {
        turnstileRef.current.innerHTML = '';
        window.turnstile.render(turnstileRef.current, {
          sitekey: siteKey,
          callback: (t) => setTurnstileToken(t),
          'expired-callback': () => setTurnstileToken(''),
        });
      }
    };

    if (window.turnstile) {
      renderWidget();
      return;
    }

    const script = document.createElement('script');
    script.src = 'https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit';
    script.async = true;
    script.defer = true;
    script.onload = renderWidget;
    document.head.appendChild(script);
  }, [siteKey]);

  const handleParse = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!note.trim()) return;
    setErrorMsg('');
    setParsing(true);

    try {
      const res = await fetch('/api/parse-note', {
        method: 'POST',
        headers: {
          'content-type': 'application/json',
          'x-device-token': getDeviceToken(),
        },
        body: JSON.stringify({
          note: note.trim(),
          todayIso: new Date().toISOString().slice(0, 10),
          defaultArea: settings.defaultArea,
          defaultCurrency: settings.currency || 'INR',
          collectionNames: collections.map((c) => c.name),
          turnstileToken: turnstileToken || undefined,
        }),
      });

      if (!res.ok) {
        const errData = (await res.json().catch(() => ({}))) as { error?: string };
        if (res.status === 429 || res.status === 503 || errData.error === 'parser_unconfigured') {
          router.push(`/add?prefillNotes=${encodeURIComponent(note.trim())}`);
          return;
        }
        setErrorMsg(
          `Parser returned "${errData.error ?? res.status}". You can switch to the manual form with your note kept intact.`,
        );
        setParsing(false);
        return;
      }

      const data = (await res.json()) as ParsedNoteResponse;
      setParsedEntries(data.entries);

      // Check existing item matches for duplicate prevention
      const matchMap: Record<number, ItemRecord[]> = {};
      for (let i = 0; i < data.entries.length; i++) {
        const entry = data.entries[i]!;
        const col =
          collections.find(
            (c) => c.name.toLowerCase() === entry.guessedCollection.toLowerCase(),
          ) ?? collections[0];
        if (col) {
          matchMap[i] = await store.findMatchingItems(col.id, entry.itemName);
        }
      }
      setMatchesByIdx(matchMap);
    } catch {
      router.push(`/add?prefillNotes=${encodeURIComponent(note.trim())}`);
      return;
    }

    setParsing(false);
  };

  const updateEntryAt = (idx: number, patch: Partial<ParsedEntry>) => {
    setParsedEntries((prev) =>
      prev ? prev.map((item, i) => (i === idx ? { ...item, ...patch } : item)) : prev,
    );
  };

  const handleSaveAll = async () => {
    if (!parsedEntries || parsedEntries.length === 0) return;
    setSaving(true);
    let lastItemId = '';

    for (let i = 0; i < parsedEntries.length; i++) {
      const draft = parsedEntries[i]!;
      const col =
        collections.find((c) => c.name.toLowerCase() === draft.guessedCollection.toLowerCase()) ??
        collections[0];
      if (!col) continue;

      const existingId = chosenExistingIdByIdx[i];
      const entryPayload = {
        visitedAt: new Date(`${draft.visitedDate}T12:00:00.000Z`).toISOString(),
        verdict: draft.verdictSuggestion,
        reason: draft.reason,
        pricePaid: draft.price
          ? {
              amount: draft.price.amount,
              currency: draft.price.currency,
              coverage: draft.price.coverage,
            }
          : null,
        notes: draft.notes,
        subItems: draft.subItems.map((s) => ({
          name: s.name,
          verdict: s.verdict,
          note: s.note,
        })),
        tags: draft.tags,
      };

      if (existingId) {
        await store.addEntry({ itemId: existingId, ...entryPayload });
        lastItemId = existingId;
      } else {
        const created = await store.createTriedItemWithEntry({
          collectionId: col.id,
          name: draft.itemName,
          area: draft.area,
          tags: draft.tags,
          entry: entryPayload,
        });
        lastItemId = created.item.id;
      }
    }

    notifyChange();
    router.push(lastItemId ? `/item/${lastItemId}` : '/');
  };

  return (
    <div className="space-y-6">
      <div className="border-b border-dashed border-[var(--hairline)] pb-4">
        <h1 className="font-label text-2xl font-bold tracking-tight">Paste Messy Note</h1>
        <p className="mt-1 font-notes text-base text-[var(--muted-ink)]">
          Write in plain English or Hinglish. Nothing is saved until you review and confirm every field.
        </p>
      </div>

      {!parsedEntries ? (
        <form onSubmit={handleParse} className="space-y-4 border border-[var(--hairline)] bg-[var(--card)] p-5">
          <label className="block space-y-1.5">
            <span className="font-label text-xs uppercase tracking-wider text-[var(--muted-ink)]">
              Your Note
            </span>
            <textarea
              rows={5}
              required
              maxLength={2000}
              value={note}
              onChange={(e) => setNote(e.target.value)}
              placeholder="Zaika butter chicken great naan meh 600 for two, go with family"
              className="w-full border border-[var(--hairline)] bg-[var(--paper)] p-3 font-notes text-base text-[var(--ink)]"
            />
          </label>

          {siteKey ? <div ref={turnstileRef} /> : null}

          {errorMsg ? (
            <div role="alert" className="border border-[var(--verdict-skip)] bg-[var(--paper)] p-3 text-sm">
              <p className="font-notes text-[var(--verdict-skip)]">{errorMsg}</p>
              <Link
                href={`/add?prefillNotes=${encodeURIComponent(note.trim())}`}
                className="mt-2 inline-block font-label text-xs uppercase underline"
              >
                Open manual form with this note →
              </Link>
            </div>
          ) : null}

          <div className="flex flex-wrap items-center justify-between gap-3">
            <Link
              href={`/add${note.trim() ? `?prefillNotes=${encodeURIComponent(note.trim())}` : ''}`}
              className="font-label text-xs uppercase tracking-wider text-[var(--muted-ink)] hover:text-[var(--ink)] hover:underline"
            >
              Skip AI · Open manual form
            </Link>

            <button
              type="submit"
              disabled={parsing || !note.trim()}
              className="min-h-[44px] border-2 border-[var(--ink)] bg-[var(--ink)] px-5 py-2 font-label text-xs font-bold uppercase tracking-wider text-[var(--paper)] disabled:opacity-50"
            >
              {parsing ? 'Reading note...' : 'Parse Note'}
            </button>
          </div>
        </form>
      ) : (
        <div className="grid gap-6 md:grid-cols-3">
          <aside className="border border-dashed border-[var(--hairline)] bg-[var(--card)] p-4 md:col-span-1">
            <h2 className="font-label text-xs font-bold uppercase tracking-wider text-[var(--muted-ink)]">
              Original Note
            </h2>
            <p className="mt-3 whitespace-pre-wrap font-notes text-base text-[var(--ink)]">
              {note}
            </p>
            <button
              type="button"
              onClick={() => setParsedEntries(null)}
              className="mt-4 font-label text-xs uppercase text-[var(--muted-ink)] underline"
            >
              Edit raw note
            </button>
          </aside>

          <div className="space-y-5 md:col-span-2">
            {parsedEntries.map((entry, idx) => {
              const uncertainSet = new Set(entry.uncertainFields);
              const matches = matchesByIdx[idx] ?? [];
              return (
                <section
                  key={idx}
                  className="space-y-4 border border-[var(--ink)] bg-[var(--card)] p-5"
                >
                  <div className="grid gap-3 sm:grid-cols-2">
                    <label className="block space-y-1">
                      <span className="font-label text-xs uppercase text-[var(--muted-ink)]">
                        Collection
                      </span>
                      <select
                        value={entry.guessedCollection}
                        onChange={(e) => updateEntryAt(idx, { guessedCollection: e.target.value })}
                        className="min-h-[42px] w-full border border-[var(--hairline)] bg-[var(--paper)] px-2.5 text-sm"
                      >
                        {collections.map((c) => (
                          <option key={c.id} value={c.name}>
                            {c.name}
                          </option>
                        ))}
                      </select>
                    </label>

                    <label className="block space-y-1">
                      <span className="font-label text-xs uppercase text-[var(--muted-ink)]">
                        Item Name
                      </span>
                      <input
                        type="text"
                        value={entry.itemName}
                        onChange={(e) => updateEntryAt(idx, { itemName: e.target.value })}
                        className="min-h-[42px] w-full border border-[var(--hairline)] bg-[var(--paper)] px-2.5 text-sm"
                      />
                    </label>
                  </div>

                  {matches.length > 0 ? (
                    <div className="border border-[var(--verdict-maybe)] bg-[var(--paper)] p-3 text-xs">
                      <p className="font-label font-bold uppercase text-[var(--verdict-maybe)]">
                        Existing item match
                      </p>
                      <select
                        value={chosenExistingIdByIdx[idx] ?? ''}
                        onChange={(e) =>
                          setChosenExistingIdByIdx((prev) => ({ ...prev, [idx]: e.target.value }))
                        }
                        className="mt-2 min-h-[38px] w-full border border-[var(--hairline)] bg-[var(--card)] px-2"
                      >
                        <option value="">Create new item &ldquo;{entry.itemName}&rdquo;</option>
                        {matches.map((m) => (
                          <option key={m.id} value={m.id}>
                            Add visit to existing &ldquo;{m.name}&rdquo;
                          </option>
                        ))}
                      </select>
                    </div>
                  ) : null}

                  <div className="grid gap-3 sm:grid-cols-2">
                    <label className="block space-y-1">
                      <span className="font-label text-xs uppercase text-[var(--muted-ink)]">
                        Verdict {uncertainSet.has('verdictSuggestion') ? '(check)' : ''}
                      </span>
                      <select
                        value={entry.verdictSuggestion}
                        onChange={(e) =>
                          updateEntryAt(idx, { verdictSuggestion: e.target.value as Verdict })
                        }
                        className={`min-h-[42px] w-full border px-2.5 text-sm ${
                          uncertainSet.has('verdictSuggestion')
                            ? 'border-dashed border-[var(--verdict-maybe)] bg-[var(--paper)]'
                            : 'border-[var(--hairline)] bg-[var(--paper)]'
                        }`}
                      >
                        <option value="go">Go</option>
                        <option value="maybe">Maybe</option>
                        <option value="skip">Skip</option>
                      </select>
                    </label>

                    <label className="block space-y-1">
                      <span className="font-label text-xs uppercase text-[var(--muted-ink)]">
                        Visit Date
                      </span>
                      <input
                        type="date"
                        value={entry.visitedDate}
                        onChange={(e) => updateEntryAt(idx, { visitedDate: e.target.value })}
                        className="min-h-[42px] w-full border border-[var(--hairline)] bg-[var(--paper)] px-2.5 text-sm"
                      />
                    </label>
                  </div>

                  <label className="block space-y-1">
                    <span className="font-label text-xs uppercase text-[var(--muted-ink)]">
                      Reason
                    </span>
                    <input
                      type="text"
                      value={entry.reason}
                      onChange={(e) => updateEntryAt(idx, { reason: e.target.value })}
                      className="min-h-[42px] w-full border border-[var(--hairline)] bg-[var(--paper)] px-2.5 text-sm"
                    />
                  </label>

                  {entry.subItems.length > 0 ? (
                    <div className="space-y-2">
                      <span className="font-label text-xs uppercase text-[var(--muted-ink)]">
                        Extracted Dishes / Sub-items
                      </span>
                      {entry.subItems.map((sub, subIdx) => (
                        <div key={subIdx} className="grid gap-2 sm:grid-cols-3">
                          <input
                            type="text"
                            value={sub.name}
                            onChange={(e) => {
                              const next = [...entry.subItems];
                              next[subIdx] = { ...sub, name: e.target.value };
                              updateEntryAt(idx, { subItems: next });
                            }}
                            className="min-h-[38px] border border-[var(--hairline)] bg-[var(--paper)] px-2 text-sm"
                          />
                          <select
                            value={sub.verdict}
                            onChange={(e) => {
                              const next = [...entry.subItems];
                              next[subIdx] = { ...sub, verdict: e.target.value as DishVerdict };
                              updateEntryAt(idx, { subItems: next });
                            }}
                            className={`min-h-[38px] border px-2 text-sm ${
                              uncertainSet.has(`subItems.${subIdx}.verdict`)
                                ? 'border-dashed border-[var(--verdict-maybe)] bg-[var(--paper)]'
                                : 'border-[var(--hairline)] bg-[var(--paper)]'
                            }`}
                          >
                            <option value="order_again">Order again</option>
                            <option value="fine">Fine</option>
                            <option value="skip">Skip</option>
                          </select>
                          <input
                            type="text"
                            value={sub.note}
                            onChange={(e) => {
                              const next = [...entry.subItems];
                              next[subIdx] = { ...sub, note: e.target.value };
                              updateEntryAt(idx, { subItems: next });
                            }}
                            placeholder="Note"
                            className="min-h-[38px] border border-[var(--hairline)] bg-[var(--paper)] px-2 text-sm"
                          />
                        </div>
                      ))}
                    </div>
                  ) : null}
                </section>
              );
            })}

            <button
              type="button"
              onClick={handleSaveAll}
              disabled={saving}
              className="min-h-[48px] w-full border-2 border-[var(--ink)] bg-[var(--ink)] px-5 py-2.5 font-label text-sm font-bold uppercase tracking-wider text-[var(--paper)] disabled:opacity-50"
            >
              {saving ? 'Saving...' : `Confirm & Stamp ${parsedEntries.length} ${parsedEntries.length === 1 ? 'Entry' : 'Entries'}`}
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
