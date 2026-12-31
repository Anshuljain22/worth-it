'use client';

import { useState } from 'react';
import { useNotebook } from '@/components/NotebookProvider';

export default function SettingsPage() {
  const {
    store,
    settings,
    syncStatus,
    syncError,
    syncUser,
    lastSyncedAt,
    updateTheme,
    signInWithEmail,
    signUpWithEmail,
    signOutSync,
    syncNow,
    notifyChange,
  } = useNotebook();

  const [draftCurrency, setDraftCurrency] = useState<string | null>(null);
  const [draftArea, setDraftArea] = useState<string | null>(null);
  const [statusMessage, setStatusMessage] = useState('');
  const [confirmErase, setConfirmErase] = useState(false);

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [authMsg, setAuthMsg] = useState('');
  const [authBusy, setAuthBusy] = useState(false);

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

  const handleAuth = async (mode: 'signin' | 'signup') => {
    setAuthMsg('');
    if (!email.trim() || !password) {
      setAuthMsg('Enter both email and password.');
      return;
    }
    setAuthBusy(true);
    if (mode === 'signin') {
      const res = await signInWithEmail(email.trim(), password);
      if (res.error) setAuthMsg(res.error);
      else setAuthMsg('Signed in. Syncing notebook...');
    } else {
      const res = await signUpWithEmail(email.trim(), password);
      if (res.error) setAuthMsg(res.error);
      else if (res.needsEmailConfirm) {
        setAuthMsg('Account created—confirm your email link, then sign in on both devices.');
      } else {
        setAuthMsg('Account created and synced.');
      }
    }
    setAuthBusy(false);
  };

  return (
    <div className="mx-auto max-w-xl space-y-8">
      <div className="border-b border-dashed border-[var(--hairline)] pb-4">
        <h1 className="font-label text-2xl font-bold tracking-tight">Settings</h1>
        <p className="mt-1 font-notes text-base text-[var(--muted-ink)]">
          Cross-device sync, appearance, defaults, and storage controls.
        </p>
      </div>

      <section id="sync" className="space-y-4 border border-[var(--ink)] bg-[var(--card)] p-5">
        <div className="flex items-center justify-between gap-2">
          <h2 className="font-label text-sm font-bold uppercase tracking-wider">
            Cross-Device Sync (Supabase)
          </h2>
          <span className="font-label text-xs uppercase text-[var(--muted-ink)]">
            {syncStatus.replace('_', ' ')}
          </span>
        </div>

        {syncStatus === 'unconfigured' ? (
          <p className="font-notes text-sm text-[var(--muted-ink)]">
            Supabase environment variables are not set yet. Running in device-only mode.
          </p>
        ) : syncUser ? (
          <div className="space-y-3">
            <p className="font-notes text-sm text-[var(--ink)]">
              Signed in as <strong>{syncUser.email}</strong>. Sign in with this same account on your phone to share your notebook automatically.
            </p>
            {lastSyncedAt ? (
              <p className="font-label text-xs tabular-nums text-[var(--muted-ink)]">
                Last synced: {new Date(lastSyncedAt).toLocaleTimeString()}
              </p>
            ) : null}
            {syncError ? (
              <p role="alert" className="font-label text-xs text-[var(--verdict-skip)]">
                {syncError}
              </p>
            ) : null}
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                disabled={syncStatus === 'syncing'}
                onClick={() => void syncNow()}
                className="min-h-[42px] border border-[var(--ink)] bg-[var(--ink)] px-4 py-2 font-label text-xs font-bold uppercase tracking-wider text-[var(--paper)] disabled:opacity-50"
              >
                {syncStatus === 'syncing' ? 'Syncing...' : 'Sync Now'}
              </button>
              <button
                type="button"
                onClick={() => void signOutSync()}
                className="min-h-[42px] border border-[var(--hairline)] px-4 py-2 font-label text-xs uppercase tracking-wider text-[var(--muted-ink)] hover:border-[var(--ink)] hover:text-[var(--ink)]"
              >
                Sign Out
              </button>
            </div>
          </div>
        ) : (
          <div className="space-y-3">
            <p className="font-notes text-sm text-[var(--muted-ink)]">
              Sign in with the same email on your laptop and phone to sync collections, items, dishes, and photos automatically.
            </p>
            <div className="grid gap-3 sm:grid-cols-2">
              <label htmlFor="sync-email" className="block space-y-1">
                <span className="font-label text-xs uppercase text-[var(--muted-ink)]">Email</span>
                <input
                  id="sync-email"
                  name="email"
                  type="email"
                  autoComplete="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="you@example.com"
                  className="min-h-[42px] w-full border border-[var(--hairline)] bg-[var(--paper)] px-3 text-sm"
                />
              </label>
              <label htmlFor="sync-password" className="block space-y-1">
                <span className="font-label text-xs uppercase text-[var(--muted-ink)]">
                  Password
                </span>
                <input
                  id="sync-password"
                  name="password"
                  type="password"
                  autoComplete="current-password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="At least 6 characters"
                  className="min-h-[42px] w-full border border-[var(--hairline)] bg-[var(--paper)] px-3 text-sm"
                />
              </label>
            </div>

            {authMsg ? (
              <p role="status" className="font-label text-xs text-[var(--ink)]">
                {authMsg}
              </p>
            ) : null}

            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                disabled={authBusy}
                onClick={() => void handleAuth('signin')}
                className="min-h-[42px] border border-[var(--ink)] bg-[var(--ink)] px-4 py-2 font-label text-xs font-bold uppercase tracking-wider text-[var(--paper)] disabled:opacity-50"
              >
                Sign In
              </button>
              <button
                type="button"
                disabled={authBusy}
                onClick={() => void handleAuth('signup')}
                className="min-h-[42px] border border-[var(--ink)] bg-[var(--paper)] px-4 py-2 font-label text-xs uppercase tracking-wider text-[var(--ink)] disabled:opacity-50"
              >
                Create Account
              </button>
            </div>
          </div>
        )}
      </section>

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
          <label htmlFor="settings-currency" className="block space-y-1">
            <span className="font-label text-xs uppercase text-[var(--muted-ink)]">Currency</span>
            <input
              id="settings-currency"
              name="currency"
              type="text"
              maxLength={8}
              value={currency}
              onChange={(e) => setDraftCurrency(e.target.value)}
              className="min-h-[42px] w-full border border-[var(--hairline)] bg-[var(--paper)] px-3 text-sm"
            />
          </label>
          <label htmlFor="settings-area" className="block space-y-1">
            <span className="font-label text-xs uppercase text-[var(--muted-ink)]">
              Default Home Area
            </span>
            <input
              id="settings-area"
              name="defaultArea"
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
            Your collections, items, verdicts, dishes, and compressed photos (with location metadata removed) are always stored locally in this browser&apos;s IndexedDB for instant offline-friendly access.
          </li>
          <li>
            When you sign in to Cross-Device Sync above, your non-sample entries sync privately to your Supabase Postgres account (protected by per-user row-level security).
          </li>
          <li>
            When you tap <strong>Parse Note</strong>, only the raw note text, today&apos;s date, your default area/currency, and collection names are sent to Google Gemini (note text is never logged).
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
              Erase All Local Data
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
