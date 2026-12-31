'use client';

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from 'react';
import {
  createNotebookStore,
  requestPersistentStorage,
  type NotebookStore,
} from '@/lib/db/notebookDb';
import { seedSampleNotebook } from '@/lib/db/sampleSeeder';
import type { SettingsRecord, UndoToken } from '@/lib/schemas/notebook';
import { getSupabaseClient } from '@/lib/sync/supabaseClient';
import { createSupabaseRemoteAdapter, syncWithRemoteAdapter } from '@/lib/sync/supabaseSync';

interface UndoState {
  message: string;
  token: UndoToken;
}

export type SyncStatus = 'unconfigured' | 'signed_out' | 'idle' | 'syncing' | 'synced' | 'error';

export interface SyncUser {
  id: string;
  email: string;
}

interface NotebookContextValue {
  store: NotebookStore;
  ready: boolean;
  revision: number;
  settings: SettingsRecord;
  syncStatus: SyncStatus;
  syncError: string;
  syncUser: SyncUser | null;
  lastSyncedAt: string | null;
  notifyChange: () => void;
  pushUndo: (message: string, token: UndoToken) => void;
  updateTheme: (theme: SettingsRecord['theme']) => Promise<void>;
  signInWithEmail: (email: string, password: string) => Promise<{ error?: string }>;
  signUpWithEmail: (email: string, password: string) => Promise<{ error?: string; needsEmailConfirm?: boolean }>;
  signOutSync: () => Promise<void>;
  syncNow: () => Promise<void>;
}

const NotebookContext = createContext<NotebookContextValue | null>(null);

const DEFAULT_SETTINGS: SettingsRecord = {
  id: 'app-settings',
  theme: 'system',
  currency: 'INR',
  defaultArea: '',
  sampleDismissed: false,
  updatedAt: '',
};

let pendingBootstrap: Promise<SettingsRecord> | null = null;

async function bootstrapNotebook(store: NotebookStore): Promise<SettingsRecord> {
  if (pendingBootstrap) return pendingBootstrap;

  pendingBootstrap = (async () => {
    await requestPersistentStorage();
    const loadedSettings = await store.getSettings();
    await store.ensureBuiltInCollections();
    if (!loadedSettings.sampleDismissed) {
      const existingItems = await store.listAllItems();
      const sampleItems = existingItems.filter((i) => i.isSample);
      const seenSampleKeys = new Set<string>();
      for (const item of sampleItems) {
        const key = `${item.collectionId}:${item.normalizedName}`;
        if (seenSampleKeys.has(key)) {
          await store.deleteItem(item.id);
        } else {
          seenSampleKeys.add(key);
        }
      }
      await seedSampleNotebook(store);
    }
    return loadedSettings;
  })().finally(() => {
    pendingBootstrap = null;
  });

  return pendingBootstrap;
}

export function NotebookProvider({ children }: { children: ReactNode }) {
  const store = useMemo(() => createNotebookStore(), []);
  const supabase = useMemo(() => getSupabaseClient(), []);

  const [ready, setReady] = useState(false);
  const [revision, setRevision] = useState(0);
  const [settings, setSettings] = useState<SettingsRecord>(DEFAULT_SETTINGS);
  const [undoState, setUndoState] = useState<UndoState | null>(null);

  const [syncUser, setSyncUser] = useState<SyncUser | null>(null);
  const [syncStatus, setSyncStatus] = useState<SyncStatus>(() =>
    supabase ? 'signed_out' : 'unconfigured',
  );
  const [syncError, setSyncError] = useState('');
  const [lastSyncedAt, setLastSyncedAt] = useState<string | null>(null);

  const syncingRef = useRef(false);
  const syncTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const applyThemeAttribute = useCallback((theme: SettingsRecord['theme']) => {
    if (typeof document === 'undefined') return;
    if (theme === 'system') {
      document.documentElement.removeAttribute('data-theme');
    } else {
      document.documentElement.setAttribute('data-theme', theme);
    }
  }, []);

  const runSync = useCallback(
    async (userId: string) => {
      if (!supabase || syncingRef.current) return;
      syncingRef.current = true;
      setSyncStatus('syncing');
      setSyncError('');
      try {
        const adapter = createSupabaseRemoteAdapter(supabase, userId);
        const result = await syncWithRemoteAdapter(store, adapter);
        setSyncStatus('synced');
        setLastSyncedAt(new Date().toISOString());
        if (result.pulledCollections > 0 || result.pulledItems > 0 || result.pulledEntries > 0) {
          setRevision((r) => r + 1);
        }
      } catch (err) {
        setSyncStatus('error');
        setSyncError(err instanceof Error ? err.message : 'Sync failed');
      } finally {
        syncingRef.current = false;
      }
    },
    [store, supabase],
  );

  const notifyChange = useCallback(() => {
    setRevision((r) => r + 1);
    if (!supabase || !syncUser) return;
    if (syncTimerRef.current) clearTimeout(syncTimerRef.current);
    syncTimerRef.current = setTimeout(() => {
      void runSync(syncUser.id);
    }, 1000);
  }, [runSync, supabase, syncUser]);

  useEffect(() => {
    let active = true;
    (async () => {
      const loadedSettings = await bootstrapNotebook(store);
      if (!active) return;
      setSettings(loadedSettings);
      applyThemeAttribute(loadedSettings.theme);
      setReady(true);
    })();
    return () => {
      active = false;
    };
  }, [applyThemeAttribute, store]);

  useEffect(() => {
    if (!supabase || !ready) return;
    let active = true;

    supabase.auth.getSession().then(({ data }) => {
      if (!active) return;
      const user = data.session?.user;
      if (user) {
        setSyncUser({ id: user.id, email: user.email ?? '' });
        void runSync(user.id);
      } else {
        setSyncUser(null);
        setSyncStatus('signed_out');
      }
    });

    const { data: sub } = supabase.auth.onAuthStateChange((_event, session) => {
      const user = session?.user;
      if (user) {
        setSyncUser({ id: user.id, email: user.email ?? '' });
        void runSync(user.id);
      } else {
        setSyncUser(null);
        setSyncStatus('signed_out');
      }
    });

    return () => {
      active = false;
      sub.subscription.unsubscribe();
    };
  }, [ready, runSync, supabase]);

  useEffect(() => {
    if (!supabase || !syncUser || !ready) return;
    const handleFocus = () => void runSync(syncUser.id);
    window.addEventListener('focus', handleFocus);
    window.addEventListener('online', handleFocus);
    return () => {
      window.removeEventListener('focus', handleFocus);
      window.removeEventListener('online', handleFocus);
    };
  }, [ready, runSync, supabase, syncUser]);

  useEffect(() => {
    let active = true;
    if (!ready) return;
    store.getSettings().then((s) => {
      if (!active) return;
      setSettings(s);
      applyThemeAttribute(s.theme);
    });
    return () => {
      active = false;
    };
  }, [applyThemeAttribute, ready, revision, store]);

  useEffect(() => {
    if (!undoState) return;
    const timer = setTimeout(() => setUndoState(null), 6000);
    return () => clearTimeout(timer);
  }, [undoState]);

  const pushUndo = useCallback((message: string, token: UndoToken) => {
    setUndoState({ message, token });
  }, []);

  const handleUndo = useCallback(async () => {
    if (!undoState) return;
    await store.undo(undoState.token);
    setUndoState(null);
    notifyChange();
  }, [notifyChange, store, undoState]);

  const updateTheme = useCallback(
    async (theme: SettingsRecord['theme']) => {
      const updated = await store.updateSettings({ theme });
      setSettings(updated);
      applyThemeAttribute(updated.theme);
      notifyChange();
    },
    [applyThemeAttribute, notifyChange, store],
  );

  const signInWithEmail = useCallback(
    async (email: string, password: string) => {
      if (!supabase) return { error: 'Supabase is not configured.' };
      const { error } = await supabase.auth.signInWithPassword({ email, password });
      if (error) return { error: error.message };
      return {};
    },
    [supabase],
  );

  const signUpWithEmail = useCallback(
    async (email: string, password: string) => {
      if (!supabase) return { error: 'Supabase is not configured.' };
      const { data, error } = await supabase.auth.signUp({ email, password });
      if (error) return { error: error.message };
      return { needsEmailConfirm: !data.session };
    },
    [supabase],
  );

  const signOutSync = useCallback(async () => {
    if (!supabase) return;
    await supabase.auth.signOut();
    setSyncUser(null);
    setSyncStatus('signed_out');
    setLastSyncedAt(null);
  }, [supabase]);

  const syncNow = useCallback(async () => {
    if (syncUser) {
      await runSync(syncUser.id);
    }
  }, [runSync, syncUser]);

  return (
    <NotebookContext.Provider
      value={{
        store,
        ready,
        revision,
        settings,
        syncStatus,
        syncError,
        syncUser,
        lastSyncedAt,
        notifyChange,
        pushUndo,
        updateTheme,
        signInWithEmail,
        signUpWithEmail,
        signOutSync,
        syncNow,
      }}
    >
      {children}

      {undoState ? (
        <div
          role="status"
          aria-live="polite"
          className="fixed bottom-4 left-1/2 z-50 flex w-[calc(100%-2rem)] max-w-md -translate-x-1/2 items-center justify-between gap-4 border-2 border-[var(--ink)] bg-[var(--card)] px-4 py-3 text-sm text-[var(--ink)]"
        >
          <span className="font-notes">{undoState.message}</span>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={handleUndo}
              className="min-h-[36px] border border-[var(--ink)] bg-[var(--ink)] px-3 py-1 font-label text-xs font-bold uppercase tracking-wider text-[var(--paper)]"
            >
              Undo
            </button>
            <button
              type="button"
              onClick={() => setUndoState(null)}
              aria-label="Dismiss undo banner"
              className="min-h-[36px] px-2 font-label text-xs text-[var(--muted-ink)] hover:text-[var(--ink)]"
            >
              Close
            </button>
          </div>
        </div>
      ) : null}
    </NotebookContext.Provider>
  );
}

export function useNotebook() {
  const ctx = useContext(NotebookContext);
  if (!ctx) {
    throw new Error('useNotebook must be used within NotebookProvider');
  }
  return ctx;
}
