'use client';

import { useState } from 'react';
import { useNotebook } from '@/components/NotebookProvider';

export default function SettingsPage() {
  const { store, settings, updateTheme, notifyChange } = useNotebook();
  const [draftCurrency, setDraftCurrency] = useState<string | null>(null);
  const [draftArea, setDraftArea] = useState<string | null>(null);
  const [statusMessage, setStatusMessage] = useState('');
  const [confirmErase, setConfirmErase] = useState(false);

  const currency = draftCurrency ?? settings.currency;
  const defaultArea = draftArea ?? settings.defaultArea;

  const handleSaveDefaults = async (e: React.FormEvent) => {
    e.preventDefault();
    await store.updateSettings({
      currency: currency.trim() || 'INR',
      defaultArea: defaultArea.trim(),
    });
    setDraftCurrency(null);
    setDraftArea(null);
    notifyChange();
    setStatusMessage('Defaults saved.');
  };

  const handleClearSample = async () => {
    await store.clearSampleData();
    await store.updateSettings({ sampleDismissed: true });
    notifyChange();
    setStatusMessage('Sample entries removed.');
  };

  const handleEraseAll = async () => {
    await store.eraseAllData();
    await store.ensureBuiltInCollections();
    await store.updateSettings({ sampleDismissed: true });
    setConfirmErase(false);
    notifyChange();
    setStatusMessage('All local notebook data erased.');
  };

  return (
    <div className="mx-auto max-w-xl space-y-8">
      <div className="border-b border-dashed border-[var(--hairline)] pb-4">
        <h1 className="font-label text-2xl font-bold tracking-tight">Settings</h1>
        <p className="mt-1 font-notes text-base text-[var(--muted-ink)]">
          Local preferences and storage details for this device.
        </p>
      </div>

      <section className="space-y-4 border border-[var(--hairline)] bg-[var(--card)] p-5">
        <h2 className="font-label text-sm font-bold uppercase tracking-wider">Appearance</h2>
        <div className="grid grid-cols-3 gap-2">
          {(['system', 'light', 'dark'] as const).map((mode) => (
            <button
              key={mode}
              type="button"
              onClick={() => updateTheme(mode)}
              aria-pressed={settings.theme === mode}
              className={`min-h-[42px] border font-label text-xs uppercase tracking-wider ${
                settings.theme === mode
                  ? 'border-2 border-[var(--ink)] bg-[var(--ink)] font-bold text-[var(--paper)]'
                  : 'border-[var(--hairline)] bg-[var(--paper)] text-[var(--muted-ink)]'
              }`}
            >
              {mode}
            </button>
          ))}
        </div>
      </section>

      <form
        onSubmit={handleSaveDefaults}
        className="space-y-4 border border-[var(--hairline)] bg-[var(--card)] p-5"
      >
        <h2 className="font-label text-sm font-bold uppercase tracking-wider">Defaults</h2>
        <div className="grid gap-3 sm:grid-cols-2">
          <label className="block space-y-1">
            <span className="font-label text-xs uppercase text-[var(--muted-ink)]">Currency</span>
            <input
              type="text"
              maxLength={8}
              value={currency}
              onChange={(e) => setDraftCurrency(e.target.value)}
              className="min-h-[42px] w-full border border-[var(--hairline)] bg-[var(--paper)] px-3 text-sm"
            />
          </label>
          <label className="block space-y-1">
            <span className="font-label text-xs uppercase text-[var(--muted-ink)]">
              Default Home Area
            </span>
            <input
              type="text"
              maxLength={120}
              value={defaultArea}
              onChange={(e) => setDraftArea(e.target.value)}
              placeholder="e.g. Indiranagar"
              className="min-h-[42px] w-full border border-[var(--hairline)] bg-[var(--paper)] px-3 text-sm"
            />
          </label>
        </div>

        <button
          type="submit"
          className="min-h-[42px] border border-[var(--ink)] bg-[var(--ink)] px-4 py-2 font-label text-xs font-bold uppercase tracking-wider text-[var(--paper)]"
        >
          Save Defaults
        </button>
      </form>

      <section className="space-y-3 border border-[var(--hairline)] bg-[var(--card)] p-5">
        <h2 className="font-label text-sm font-bold uppercase tracking-wider">
          What is stored where
        </h2>
        <ul className="list-disc space-y-1.5 pl-5 font-notes text-sm text-[var(--muted-ink)]">
          <li>
            Your collections, items, verdicts, dishes, and compressed photos (with location metadata removed) stay strictly in this browser&apos;s IndexedDB on this device.
          </li>
          <li>
            There are no user accounts, sync servers, or backup downloads in version 1—clearing browser storage erases this notebook.
          </li>
          <li>
            When you tap <strong>Parse Note</strong>, only the raw note text, today&apos;s date, your default area/currency, and collection names are sent to Google Gemini (note text is never stored or logged by this app).
          </li>
          <li>
            Origin checks and Upstash Redis rate limiting protect the note parser endpoint against automated abuse.
          </li>
        </ul>
      </section>

      <section className="space-y-3 border border-[var(--verdict-skip)] bg-[var(--card)] p-5">
        <h2 className="font-label text-sm font-bold uppercase tracking-wider text-[var(--verdict-skip)]">
          Data Controls
        </h2>
        <div className="flex flex-wrap gap-3">
          <button
            type="button"
            onClick={handleClearSample}
            className="min-h-[42px] border border-[var(--ink)] px-3.5 py-2 font-label text-xs uppercase tracking-wider"
          >
            Clear Sample Data
          </button>

          {!confirmErase ? (
            <button
              type="button"
              onClick={() => setConfirmErase(true)}
              className="min-h-[42px] border border-[var(--verdict-skip)] px-3.5 py-2 font-label text-xs uppercase tracking-wider text-[var(--verdict-skip)]"
            >
              Erase All Data on This Device
            </button>
          ) : (
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={handleEraseAll}
                className="min-h-[42px] border border-[var(--verdict-skip)] bg-[var(--verdict-skip)] px-3.5 py-2 font-label text-xs font-bold uppercase tracking-wider text-[var(--paper)]"
              >
                Confirm Permanent Erase
              </button>
              <button
                type="button"
                onClick={() => setConfirmErase(false)}
                className="min-h-[42px] px-3 font-label text-xs uppercase text-[var(--muted-ink)]"
              >
                Cancel
              </button>
            </div>
          )}
        </div>

        {statusMessage ? (
          <p role="status" className="font-label text-xs text-[var(--verdict-go)]">
            {statusMessage}
          </p>
        ) : null}
      </section>
    </div>
  );
}
