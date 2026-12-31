'use client';

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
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

interface UndoState {
  message: string;
  token: UndoToken;
}

interface NotebookContextValue {
  store: NotebookStore;
  ready: boolean;
  revision: number;
  settings: SettingsRecord;
  notifyChange: () => void;
  pushUndo: (message: string, token: UndoToken) => void;
  updateTheme: (theme: SettingsRecord['theme']) => Promise<void>;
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
      // Heal any prior StrictMode-duplicated sample items without touching real user entries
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
  const [ready, setReady] = useState(false);
  const [revision, setRevision] = useState(0);
  const [settings, setSettings] = useState<SettingsRecord>(DEFAULT_SETTINGS);
  const [undoState, setUndoState] = useState<UndoState | null>(null);

  const notifyChange = useCallback(() => {
    setRevision((r) => r + 1);
  }, []);

  const applyThemeAttribute = useCallback((theme: SettingsRecord['theme']) => {
    if (typeof document === 'undefined') return;
    if (theme === 'system') {
      document.documentElement.removeAttribute('data-theme');
    } else {
      document.documentElement.setAttribute('data-theme', theme);
    }
  }, []);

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

  return (
    <NotebookContext.Provider
      value={{
        store,
        ready,
        revision,
        settings,
        notifyChange,
        pushUndo,
        updateTheme,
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
