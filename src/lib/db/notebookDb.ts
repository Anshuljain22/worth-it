import {
  BUILTIN_TEMPLATES,
  createCustomCollectionSchema,
  updateCustomCollectionSchema,
  type CreateCustomCollectionInput,
  type UpdateCustomCollectionInput,
} from '@/lib/collections/templates';
import {
  createEntryInputSchema,
  createId,
  createTriedItemWithEntryInputSchema,
  createWantToTryInputSchema,
  normalizeItemName,
  settingsPatchSchema,
  slugifyCollectionName,
  type CollectionRecord,
  type CreateEntryInput,
  type CreateTriedItemWithEntryInput,
  type CreateWantToTryInput,
  type EntryRecord,
  type ItemRecord,
  type SettingsPatch,
  type SettingsRecord,
  type UndoToken,
  type Verdict,
} from '@/lib/schemas/notebook';

export const DEFAULT_DB_NAME = 'worth-it-db';
export const DB_VERSION = 2;

const STORES = {
  collections: 'collections',
  items: 'items',
  entries: 'entries',
  settings: 'settings',
} as const;

export interface NotebookDbOptions {
  idb?: IDBFactory;
  dbName?: string;
}

function getIdbFactory(idb?: IDBFactory): IDBFactory {
  if (idb) return idb;
  if (typeof globalThis.indexedDB !== 'undefined') {
    return globalThis.indexedDB;
  }
  throw new Error('IndexedDB is not available in this environment.');
}

function requestToPromise<T>(req: IDBRequest<T>): Promise<T> {
  return new Promise((resolve, reject) => {
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error ?? new Error('IndexedDB request failed.'));
  });
}

function transactionDone(tx: IDBTransaction): Promise<void> {
  return new Promise((resolve, reject) => {
    tx.oncomplete = () => resolve();
    tx.onabort = () => reject(tx.error ?? new Error('IndexedDB transaction aborted.'));
    tx.onerror = () => reject(tx.error ?? new Error('IndexedDB transaction failed.'));
  });
}

function ensureStore(
  db: IDBDatabase,
  name: string,
  options: IDBObjectStoreParameters,
  tx: IDBTransaction,
): IDBObjectStore {
  if (db.objectStoreNames.contains(name)) {
    return tx.objectStore(name);
  }
  return db.createObjectStore(name, options);
}

function ensureIndex(
  store: IDBObjectStore,
  indexName: string,
  keyPath: string | string[],
  options?: IDBIndexParameters,
) {
  if (!store.indexNames.contains(indexName)) {
    store.createIndex(indexName, keyPath, options);
  }
}

function migrateLegacyRecords(tx: IDBTransaction) {
  const migrateStore = (
    storeName: string,
    patch: (record: Record<string, unknown>) => Record<string, unknown>,
  ) => {
    const store = tx.objectStore(storeName);
    const req = store.openCursor();
    req.onsuccess = () => {
      const cursor = req.result;
      if (!cursor) return;
      const updated = patch(cursor.value as Record<string, unknown>);
      cursor.update(updated);
      cursor.continue();
    };
  };

  migrateStore(STORES.collections, (col) => ({
    ...col,
    deletedAt: (col.deletedAt as string | null | undefined) ?? null,
  }));

  migrateStore(STORES.items, (item) => ({
    ...item,
    normalizedName:
      (item.normalizedName as string | undefined) ??
      normalizeItemName(String(item.name ?? '')),
    area: (item.area as string | undefined) ?? '',
    coordinates: (item.coordinates as ItemRecord['coordinates']) ?? null,
    status: (item.status as ItemRecord['status']) ?? 'tried',
    recommendedBy: (item.recommendedBy as string | undefined) ?? '',
    recommendedNote: (item.recommendedNote as string | undefined) ?? '',
    manualVerdictOverride: (item.manualVerdictOverride as Verdict | null) ?? null,
    overallVerdict: (item.overallVerdict as Verdict | null) ?? null,
    overallScore: (item.overallScore as number | null) ?? null,
    isSample: (item.isSample as boolean | undefined) ?? false,
    deletedAt: (item.deletedAt as string | null | undefined) ?? null,
  }));

  migrateStore(STORES.entries, (entry) => ({
    ...entry,
    score: (entry.score as number | null) ?? null,
    pricePaid: (entry.pricePaid as EntryRecord['pricePaid']) ?? null,
    whoWith: (entry.whoWith as string | undefined) ?? '',
    notes: (entry.notes as string | undefined) ?? '',
    photos: (entry.photos as EntryRecord['photos']) ?? [],
    isSample: (entry.isSample as boolean | undefined) ?? false,
    deletedAt: (entry.deletedAt as string | null | undefined) ?? null,
  }));
}

export async function openNotebookDatabase(options: NotebookDbOptions = {}): Promise<IDBDatabase> {
  const idb = getIdbFactory(options.idb);
  const dbName = options.dbName ?? DEFAULT_DB_NAME;

  return new Promise((resolve, reject) => {
    const req = idb.open(dbName, DB_VERSION);

    req.onupgradeneeded = (event) => {
      const db = req.result;
      const tx = req.transaction;
      if (!tx) return;

      const collections = ensureStore(db, STORES.collections, { keyPath: 'id' }, tx);
      ensureIndex(collections, 'by_slug', 'slug', { unique: false });
      ensureIndex(collections, 'by_deletedAt', 'deletedAt', { unique: false });

      const items = ensureStore(db, STORES.items, { keyPath: 'id' }, tx);
      ensureIndex(items, 'by_collectionId', 'collectionId', { unique: false });
      ensureIndex(items, 'by_status', 'status', { unique: false });
      ensureIndex(items, 'by_deletedAt', 'deletedAt', { unique: false });

      const entries = ensureStore(db, STORES.entries, { keyPath: 'id' }, tx);
      ensureIndex(entries, 'by_itemId', 'itemId', { unique: false });
      ensureIndex(entries, 'by_visitedAt', 'visitedAt', { unique: false });
      ensureIndex(entries, 'by_deletedAt', 'deletedAt', { unique: false });

      ensureStore(db, STORES.settings, { keyPath: 'id' }, tx);

      if (event.oldVersion > 0 && event.oldVersion < 2) {
        migrateLegacyRecords(tx);
      }
    };

    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error ?? new Error('Failed to open IndexedDB.'));
  });
}

export async function requestPersistentStorage(): Promise<boolean> {
  if (typeof navigator === 'undefined' || !navigator.storage?.persist) {
    return false;
  }
  return navigator.storage.persist();
}

function defaultSettings(now = new Date().toISOString()): SettingsRecord {
  return {
    id: 'app-settings',
    theme: 'system',
    currency: 'INR',
    defaultArea: '',
    sampleDismissed: false,
    updatedAt: now,
  };
}

function sortEntriesLatestFirst(entries: EntryRecord[]): EntryRecord[] {
  return [...entries].sort((a, b) => {
    const visitedDiff = b.visitedAt.localeCompare(a.visitedAt);
    if (visitedDiff !== 0) return visitedDiff;
    return b.createdAt.localeCompare(a.createdAt);
  });
}

function deriveItemVerdictFromEntries(
  item: ItemRecord,
  activeEntries: EntryRecord[],
  now: string,
): ItemRecord {
  const latest = sortEntriesLatestFirst(activeEntries)[0];
  const derivedVerdict = latest ? latest.verdict : null;
  const derivedScore = latest ? latest.score : null;

  return {
    ...item,
    overallVerdict: item.manualVerdictOverride ?? derivedVerdict,
    overallScore: derivedScore,
    updatedAt: now,
  };
}

export function createNotebookStore(options: NotebookDbOptions = {}) {
  const dbName = options.dbName ?? DEFAULT_DB_NAME;

  async function withDb<T>(
    storeNames: string[],
    mode: IDBTransactionMode,
    work: (tx: IDBTransaction) => Promise<T>,
  ): Promise<T> {
    const db = await openNotebookDatabase(options);
    try {
      const tx = db.transaction(storeNames, mode);
      const result = await work(tx);
      await transactionDone(tx);
      return result;
    } finally {
      db.close();
    }
  }

  async function ensureBuiltInCollections(): Promise<CollectionRecord[]> {
    return withDb([STORES.collections], 'readwrite', async (tx) => {
      const store = tx.objectStore(STORES.collections);
      const existing = (await requestToPromise(store.getAll())) as CollectionRecord[];
      const existingIds = new Set(existing.map((c) => c.id));
      const now = new Date().toISOString();

      for (const tpl of BUILTIN_TEMPLATES) {
        if (!existingIds.has(tpl.id)) {
          const record: CollectionRecord = {
            id: tpl.id,
            slug: tpl.slug,
            name: tpl.name,
            isBuiltIn: true,
            labelKind: tpl.labelKind,
            fields: tpl.fields,
            createdAt: now,
            updatedAt: now,
            deletedAt: null,
          };
          store.put(record);
          existing.push(record);
        }
      }

      return existing.filter((c) => c.deletedAt === null);
    });
  }

  async function listCollections(): Promise<CollectionRecord[]> {
    return withDb([STORES.collections], 'readonly', async (tx) => {
      const all = (await requestToPromise(
        tx.objectStore(STORES.collections).getAll(),
      )) as CollectionRecord[];
      return all
        .filter((c) => c.deletedAt === null)
        .sort((a, b) => Number(b.isBuiltIn) - Number(a.isBuiltIn) || a.createdAt.localeCompare(b.createdAt));
    });
  }

  async function getCollection(id: string): Promise<CollectionRecord | null> {
    return withDb([STORES.collections], 'readonly', async (tx) => {
      const found = (await requestToPromise(
        tx.objectStore(STORES.collections).get(id),
      )) as CollectionRecord | undefined;
      return found && found.deletedAt === null ? found : null;
    });
  }

  async function createCustomCollection(
    rawInput: CreateCustomCollectionInput,
  ): Promise<CollectionRecord> {
    const input = createCustomCollectionSchema.parse(rawInput);
    return withDb([STORES.collections], 'readwrite', async (tx) => {
      const store = tx.objectStore(STORES.collections);
      const existing = (await requestToPromise(store.getAll())) as CollectionRecord[];
      const baseSlug = slugifyCollectionName(input.name);
      const existingSlugs = new Set(existing.filter((c) => c.deletedAt === null).map((c) => c.slug));
      let slug = baseSlug;
      let suffix = 2;
      while (existingSlugs.has(slug)) {
        slug = `${baseSlug}-${suffix++}`;
      }

      const now = new Date().toISOString();
      const record: CollectionRecord = {
        id: createId(),
        slug,
        name: input.name,
        isBuiltIn: false,
        labelKind: input.labelKind,
        fields: input.fields,
        createdAt: now,
        updatedAt: now,
        deletedAt: null,
      };
      store.put(record);
      return record;
    });
  }

  async function updateCustomCollection(
    id: string,
    rawInput: UpdateCustomCollectionInput,
  ): Promise<CollectionRecord> {
    const input = updateCustomCollectionSchema.parse(rawInput);
    return withDb([STORES.collections], 'readwrite', async (tx) => {
      const store = tx.objectStore(STORES.collections);
      const existing = (await requestToPromise(store.get(id))) as CollectionRecord | undefined;
      if (!existing || existing.deletedAt !== null) {
        throw new Error(`Collection "${id}" not found.`);
      }
      if (existing.isBuiltIn) {
        throw new Error('Built-in collections cannot be structurally modified.');
      }

      const updated: CollectionRecord = {
        ...existing,
        name: input.name ?? existing.name,
        labelKind: input.labelKind ?? existing.labelKind,
        fields: input.fields ?? existing.fields,
        updatedAt: new Date().toISOString(),
      };
      store.put(updated);
      return updated;
    });
  }

  async function deleteCollection(id: string): Promise<UndoToken> {
    return withDb([STORES.collections, STORES.items, STORES.entries], 'readwrite', async (tx) => {
      const colStore = tx.objectStore(STORES.collections);
      const itemStore = tx.objectStore(STORES.items);
      const entryStore = tx.objectStore(STORES.entries);

      const col = (await requestToPromise(colStore.get(id))) as CollectionRecord | undefined;
      if (!col || col.deletedAt !== null) {
        throw new Error(`Collection "${id}" not found.`);
      }
      if (col.isBuiltIn) {
        throw new Error('Built-in collections cannot be deleted.');
      }

      const deletedAt = new Date().toISOString();
      colStore.put({ ...col, deletedAt, updatedAt: deletedAt });

      const allItems = (await requestToPromise(itemStore.getAll())) as ItemRecord[];
      const targetItems = allItems.filter((i) => i.collectionId === id && i.deletedAt === null);
      const itemIds = targetItems.map((i) => i.id);
      const itemIdSet = new Set(itemIds);

      for (const item of targetItems) {
        itemStore.put({ ...item, deletedAt, updatedAt: deletedAt });
      }

      const allEntries = (await requestToPromise(entryStore.getAll())) as EntryRecord[];
      const targetEntries = allEntries.filter((e) => itemIdSet.has(e.itemId) && e.deletedAt === null);
      const entryIds = targetEntries.map((e) => e.id);

      for (const entry of targetEntries) {
        entryStore.put({ ...entry, deletedAt, updatedAt: deletedAt });
      }

      return {
        kind: 'collection',
        deletedAt,
        collectionIds: [id],
        itemIds,
        entryIds,
      };
    });
  }

  async function getItem(id: string): Promise<ItemRecord | null> {
    return withDb([STORES.items], 'readonly', async (tx) => {
      const item = (await requestToPromise(
        tx.objectStore(STORES.items).get(id),
      )) as ItemRecord | undefined;
      return item && item.deletedAt === null ? item : null;
    });
  }

  async function listItemsByCollection(collectionId: string): Promise<ItemRecord[]> {
    return withDb([STORES.items], 'readonly', async (tx) => {
      const all = (await requestToPromise(tx.objectStore(STORES.items).getAll())) as ItemRecord[];
      return all
        .filter((i) => i.collectionId === collectionId && i.deletedAt === null)
        .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
    });
  }

  async function createWantToTryItem(rawInput: CreateWantToTryInput): Promise<ItemRecord> {
    const input = createWantToTryInputSchema.parse(rawInput);
    return withDb([STORES.collections, STORES.items], 'readwrite', async (tx) => {
      const col = (await requestToPromise(
        tx.objectStore(STORES.collections).get(input.collectionId),
      )) as CollectionRecord | undefined;
      if (!col || col.deletedAt !== null) {
        throw new Error(`Collection "${input.collectionId}" not found.`);
      }

      const now = new Date().toISOString();
      const item: ItemRecord = {
        id: createId(),
        collectionId: input.collectionId,
        name: input.name,
        normalizedName: normalizeItemName(input.name),
        area: input.area ?? '',
        coordinates: input.coordinates ?? null,
        status: 'want_to_try',
        recommendedBy: input.recommendedBy ?? '',
        recommendedNote: input.recommendedNote ?? '',
        manualVerdictOverride: null,
        overallVerdict: null,
        overallScore: null,
        attributes: input.attributes ?? {},
        tags: input.tags ?? [],
        isSample: input.isSample ?? false,
        createdAt: now,
        updatedAt: now,
        deletedAt: null,
      };
      tx.objectStore(STORES.items).put(item);
      return item;
    });
  }

  function buildEntryRecord(
    input: CreateEntryInput,
    now: string,
    fallbackSample: boolean,
  ): EntryRecord {
    return {
      id: createId(),
      itemId: input.itemId,
      visitedAt: input.visitedAt ?? now,
      verdict: input.verdict,
      reason: input.reason,
      score: input.score ?? null,
      pricePaid: input.pricePaid ?? null,
      whoWith: input.whoWith ?? '',
      notes: input.notes ?? '',
      subItems: (input.subItems ?? []).map((sub) => ({
        id: sub.id ?? createId(),
        name: sub.name,
        verdict: sub.verdict,
        note: sub.note ?? '',
      })),
      photos: input.photos ?? [],
      tags: input.tags ?? [],
      isSample: input.isSample ?? fallbackSample,
      createdAt: now,
      updatedAt: now,
      deletedAt: null,
    };
  }

  async function createTriedItemWithEntry(
    rawInput: CreateTriedItemWithEntryInput,
  ): Promise<{ item: ItemRecord; entry: EntryRecord }> {
    const input = createTriedItemWithEntryInputSchema.parse(rawInput);
    return withDb([STORES.collections, STORES.items, STORES.entries], 'readwrite', async (tx) => {
      const col = (await requestToPromise(
        tx.objectStore(STORES.collections).get(input.collectionId),
      )) as CollectionRecord | undefined;
      if (!col || col.deletedAt !== null) {
        throw new Error(`Collection "${input.collectionId}" not found.`);
      }

      const now = new Date().toISOString();
      const itemId = createId();
      const entry = buildEntryRecord(
        createEntryInputSchema.parse({ ...input.entry, itemId }),
        now,
        input.isSample ?? false,
      );

      const item: ItemRecord = {
        id: itemId,
        collectionId: input.collectionId,
        name: input.name,
        normalizedName: normalizeItemName(input.name),
        area: input.area ?? '',
        coordinates: input.coordinates ?? null,
        status: 'tried',
        recommendedBy: '',
        recommendedNote: '',
        manualVerdictOverride: null,
        overallVerdict: entry.verdict,
        overallScore: entry.score,
        attributes: input.attributes ?? {},
        tags: input.tags ?? [],
        isSample: input.isSample ?? false,
        createdAt: now,
        updatedAt: now,
        deletedAt: null,
      };

      tx.objectStore(STORES.items).put(item);
      tx.objectStore(STORES.entries).put(entry);
      return { item, entry };
    });
  }

  async function promoteWantToTryItem(
    itemId: string,
    rawEntryInput: Omit<CreateEntryInput, 'itemId'>,
  ): Promise<{ item: ItemRecord; entry: EntryRecord }> {
    const parsedEntry = createEntryInputSchema.parse({ ...rawEntryInput, itemId });
    return withDb([STORES.items, STORES.entries], 'readwrite', async (tx) => {
      const itemStore = tx.objectStore(STORES.items);
      const entryStore = tx.objectStore(STORES.entries);

      const existing = (await requestToPromise(itemStore.get(itemId))) as ItemRecord | undefined;
      if (!existing || existing.deletedAt !== null) {
        throw new Error(`Item "${itemId}" not found.`);
      }

      const now = new Date().toISOString();
      const entry = buildEntryRecord(parsedEntry, now, existing.isSample);
      entryStore.put(entry);

      const allEntries = (await requestToPromise(entryStore.getAll())) as EntryRecord[];
      const activeEntries = allEntries.filter(
        (e) => e.itemId === itemId && e.deletedAt === null,
      );
      const updatedItem = deriveItemVerdictFromEntries(
        { ...existing, status: 'tried' },
        activeEntries,
        now,
      );
      itemStore.put(updatedItem);

      return { item: updatedItem, entry };
    });
  }

  async function addEntry(rawInput: CreateEntryInput): Promise<EntryRecord> {
    const input = createEntryInputSchema.parse(rawInput);
    return withDb([STORES.items, STORES.entries], 'readwrite', async (tx) => {
      const itemStore = tx.objectStore(STORES.items);
      const entryStore = tx.objectStore(STORES.entries);

      const item = (await requestToPromise(itemStore.get(input.itemId))) as ItemRecord | undefined;
      if (!item || item.deletedAt !== null) {
        throw new Error(`Item "${input.itemId}" not found.`);
      }

      const now = new Date().toISOString();
      const entry = buildEntryRecord(input, now, item.isSample);
      entryStore.put(entry);

      const allEntries = (await requestToPromise(entryStore.getAll())) as EntryRecord[];
      const activeEntries = allEntries.filter(
        (e) => e.itemId === input.itemId && e.deletedAt === null,
      );
      const updatedItem = deriveItemVerdictFromEntries(
        { ...item, status: 'tried' },
        activeEntries,
        now,
      );
      itemStore.put(updatedItem);

      return entry;
    });
  }

  async function listEntriesForItem(itemId: string): Promise<EntryRecord[]> {
    return withDb([STORES.entries], 'readonly', async (tx) => {
      const all = (await requestToPromise(tx.objectStore(STORES.entries).getAll())) as EntryRecord[];
      return sortEntriesLatestFirst(all.filter((e) => e.itemId === itemId && e.deletedAt === null));
    });
  }

  async function setManualVerdictOverride(
    itemId: string,
    verdict: Verdict | null,
  ): Promise<ItemRecord> {
    return withDb([STORES.items, STORES.entries], 'readwrite', async (tx) => {
      const itemStore = tx.objectStore(STORES.items);
      const entryStore = tx.objectStore(STORES.entries);

      const item = (await requestToPromise(itemStore.get(itemId))) as ItemRecord | undefined;
      if (!item || item.deletedAt !== null) {
        throw new Error(`Item "${itemId}" not found.`);
      }

      const allEntries = (await requestToPromise(entryStore.getAll())) as EntryRecord[];
      const activeEntries = allEntries.filter(
        (e) => e.itemId === itemId && e.deletedAt === null,
      );
      const now = new Date().toISOString();
      const updated = deriveItemVerdictFromEntries(
        { ...item, manualVerdictOverride: verdict },
        activeEntries,
        now,
      );
      itemStore.put(updated);
      return updated;
    });
  }

  async function deleteItem(itemId: string): Promise<UndoToken> {
    return withDb([STORES.items, STORES.entries], 'readwrite', async (tx) => {
      const itemStore = tx.objectStore(STORES.items);
      const entryStore = tx.objectStore(STORES.entries);

      const item = (await requestToPromise(itemStore.get(itemId))) as ItemRecord | undefined;
      if (!item || item.deletedAt !== null) {
        throw new Error(`Item "${itemId}" not found.`);
      }

      const deletedAt = new Date().toISOString();
      itemStore.put({ ...item, deletedAt, updatedAt: deletedAt });

      const allEntries = (await requestToPromise(entryStore.getAll())) as EntryRecord[];
      const targetEntries = allEntries.filter((e) => e.itemId === itemId && e.deletedAt === null);
      for (const entry of targetEntries) {
        entryStore.put({ ...entry, deletedAt, updatedAt: deletedAt });
      }

      return {
        kind: 'item',
        deletedAt,
        collectionIds: [],
        itemIds: [itemId],
        entryIds: targetEntries.map((e) => e.id),
      };
    });
  }

  async function deleteEntry(entryId: string): Promise<UndoToken> {
    return withDb([STORES.items, STORES.entries], 'readwrite', async (tx) => {
      const itemStore = tx.objectStore(STORES.items);
      const entryStore = tx.objectStore(STORES.entries);

      const entry = (await requestToPromise(entryStore.get(entryId))) as EntryRecord | undefined;
      if (!entry || entry.deletedAt !== null) {
        throw new Error(`Entry "${entryId}" not found.`);
      }

      const deletedAt = new Date().toISOString();
      entryStore.put({ ...entry, deletedAt, updatedAt: deletedAt });

      const item = (await requestToPromise(itemStore.get(entry.itemId))) as ItemRecord | undefined;
      if (item && item.deletedAt === null) {
        const allEntries = (await requestToPromise(entryStore.getAll())) as EntryRecord[];
        const activeEntries = allEntries.filter(
          (e) => e.itemId === item.id && e.deletedAt === null,
        );
        itemStore.put(deriveItemVerdictFromEntries(item, activeEntries, deletedAt));
      }

      return {
        kind: 'entry',
        deletedAt,
        collectionIds: [],
        itemIds: [],
        entryIds: [entryId],
      };
    });
  }

  async function undo(token: UndoToken): Promise<void> {
    await withDb([STORES.collections, STORES.items, STORES.entries], 'readwrite', async (tx) => {
      const colStore = tx.objectStore(STORES.collections);
      const itemStore = tx.objectStore(STORES.items);
      const entryStore = tx.objectStore(STORES.entries);
      const now = new Date().toISOString();
      const affectedItemIds = new Set<string>(token.itemIds);

      for (const colId of token.collectionIds) {
        const col = (await requestToPromise(colStore.get(colId))) as CollectionRecord | undefined;
        if (col && col.deletedAt === token.deletedAt) {
          colStore.put({ ...col, deletedAt: null, updatedAt: now });
        }
      }

      for (const itemId of token.itemIds) {
        const item = (await requestToPromise(itemStore.get(itemId))) as ItemRecord | undefined;
        if (item && item.deletedAt === token.deletedAt) {
          itemStore.put({ ...item, deletedAt: null, updatedAt: now });
        }
      }

      for (const entryId of token.entryIds) {
        const entry = (await requestToPromise(entryStore.get(entryId))) as EntryRecord | undefined;
        if (entry && entry.deletedAt === token.deletedAt) {
          entryStore.put({ ...entry, deletedAt: null, updatedAt: now });
          affectedItemIds.add(entry.itemId);
        }
      }

      const allEntries = (await requestToPromise(entryStore.getAll())) as EntryRecord[];
      for (const itemId of affectedItemIds) {
        const item = (await requestToPromise(itemStore.get(itemId))) as ItemRecord | undefined;
        if (item && item.deletedAt === null) {
          const active = allEntries.filter((e) => e.itemId === itemId && e.deletedAt === null);
          itemStore.put(deriveItemVerdictFromEntries(item, active, now));
        }
      }
    });
  }

  async function clearSampleData(): Promise<void> {
    await withDb([STORES.items, STORES.entries], 'readwrite', async (tx) => {
      const itemStore = tx.objectStore(STORES.items);
      const entryStore = tx.objectStore(STORES.entries);

      const items = (await requestToPromise(itemStore.getAll())) as ItemRecord[];
      for (const item of items) {
        if (item.isSample) {
          itemStore.delete(item.id);
        }
      }

      const entries = (await requestToPromise(entryStore.getAll())) as EntryRecord[];
      for (const entry of entries) {
        if (entry.isSample) {
          entryStore.delete(entry.id);
        }
      }
    });
  }

  async function getSettings(): Promise<SettingsRecord> {
    return withDb([STORES.settings], 'readonly', async (tx) => {
      const existing = (await requestToPromise(
        tx.objectStore(STORES.settings).get('app-settings'),
      )) as SettingsRecord | undefined;
      return existing ?? defaultSettings();
    });
  }

  async function updateSettings(patch: SettingsPatch): Promise<SettingsRecord> {
    const validated = settingsPatchSchema.parse(patch);
    return withDb([STORES.settings], 'readwrite', async (tx) => {
      const store = tx.objectStore(STORES.settings);
      const existing = ((await requestToPromise(store.get('app-settings'))) as
        | SettingsRecord
        | undefined) ?? defaultSettings();
      const updated: SettingsRecord = {
        ...existing,
        ...validated,
        updatedAt: new Date().toISOString(),
      };
      store.put(updated);
      return updated;
    });
  }

  async function getCollectionBySlug(slug: string): Promise<CollectionRecord | null> {
    return withDb([STORES.collections], 'readonly', async (tx) => {
      const all = (await requestToPromise(
        tx.objectStore(STORES.collections).getAll(),
      )) as CollectionRecord[];
      return all.find((c) => c.slug === slug && c.deletedAt === null) ?? null;
    });
  }

  async function listAllItems(): Promise<ItemRecord[]> {
    return withDb([STORES.items], 'readonly', async (tx) => {
      const all = (await requestToPromise(tx.objectStore(STORES.items).getAll())) as ItemRecord[];
      return all
        .filter((i) => i.deletedAt === null)
        .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
    });
  }

  async function listAllEntries(): Promise<EntryRecord[]> {
    return withDb([STORES.entries], 'readonly', async (tx) => {
      const all = (await requestToPromise(tx.objectStore(STORES.entries).getAll())) as EntryRecord[];
      return sortEntriesLatestFirst(all.filter((e) => e.deletedAt === null));
    });
  }

  async function listRecentEntries(
    limit = 20,
  ): Promise<Array<{ entry: EntryRecord; item: ItemRecord }>> {
    return withDb([STORES.items, STORES.entries], 'readonly', async (tx) => {
      const allItems = (await requestToPromise(tx.objectStore(STORES.items).getAll())) as ItemRecord[];
      const allEntries = (await requestToPromise(
        tx.objectStore(STORES.entries).getAll(),
      )) as EntryRecord[];

      const itemById = new Map(
        allItems.filter((i) => i.deletedAt === null).map((i) => [i.id, i]),
      );

      const results: Array<{ entry: EntryRecord; item: ItemRecord }> = [];
      for (const entry of sortEntriesLatestFirst(allEntries.filter((e) => e.deletedAt === null))) {
        const item = itemById.get(entry.itemId);
        if (item) {
          results.push({ entry, item });
          if (results.length >= limit) break;
        }
      }
      return results;
    });
  }

  async function findMatchingItems(collectionId: string, queryName: string): Promise<ItemRecord[]> {
    const target = normalizeItemName(queryName);
    if (!target) return [];
    const items = await listItemsByCollection(collectionId);
    return items.filter(
      (item) =>
        item.normalizedName === target ||
        item.normalizedName.includes(target) ||
        target.includes(item.normalizedName),
    );
  }

  async function updateItem(
    itemId: string,
    patch: Partial<
      Pick<
        ItemRecord,
        | 'name'
        | 'area'
        | 'attributes'
        | 'tags'
        | 'recommendedBy'
        | 'recommendedNote'
      >
    >,
  ): Promise<ItemRecord> {
    return withDb([STORES.items], 'readwrite', async (tx) => {
      const itemStore = tx.objectStore(STORES.items);
      const existing = (await requestToPromise(itemStore.get(itemId))) as ItemRecord | undefined;
      if (!existing || existing.deletedAt !== null) {
        throw new Error(`Item "${itemId}" not found.`);
      }

      const nextName = patch.name !== undefined ? patch.name.trim() : existing.name;
      if (!nextName) {
        throw new Error('Item name cannot be empty.');
      }

      const updated: ItemRecord = {
        ...existing,
        name: nextName,
        normalizedName: normalizeItemName(nextName),
        area: patch.area ?? existing.area,
        attributes: patch.attributes ?? existing.attributes,
        tags: patch.tags ?? existing.tags,
        recommendedBy: patch.recommendedBy ?? existing.recommendedBy,
        recommendedNote: patch.recommendedNote ?? existing.recommendedNote,
        updatedAt: new Date().toISOString(),
      };
      itemStore.put(updated);
      return updated;
    });
  }

  async function updateEntry(
    entryId: string,
    patch: Partial<
      Pick<
        CreateEntryInput,
        'visitedAt' | 'verdict' | 'reason' | 'score' | 'pricePaid' | 'whoWith' | 'notes' | 'subItems' | 'photos' | 'tags'
      >
    >,
  ): Promise<EntryRecord> {
    return withDb([STORES.items, STORES.entries], 'readwrite', async (tx) => {
      const itemStore = tx.objectStore(STORES.items);
      const entryStore = tx.objectStore(STORES.entries);

      const existing = (await requestToPromise(entryStore.get(entryId))) as EntryRecord | undefined;
      if (!existing || existing.deletedAt !== null) {
        throw new Error(`Entry "${entryId}" not found.`);
      }

      const now = new Date().toISOString();
      const updated: EntryRecord = {
        ...existing,
        visitedAt: patch.visitedAt ?? existing.visitedAt,
        verdict: patch.verdict ?? existing.verdict,
        reason: patch.reason ?? existing.reason,
        score: patch.score !== undefined ? patch.score : existing.score,
        pricePaid: patch.pricePaid !== undefined ? patch.pricePaid : existing.pricePaid,
        whoWith: patch.whoWith ?? existing.whoWith,
        notes: patch.notes ?? existing.notes,
        subItems: patch.subItems
          ? patch.subItems.map((sub) => ({
              id: sub.id ?? createId(),
              name: sub.name,
              verdict: sub.verdict,
              note: sub.note ?? '',
            }))
          : existing.subItems,
        photos: patch.photos ?? existing.photos,
        tags: patch.tags ?? existing.tags,
        updatedAt: now,
      };
      entryStore.put(updated);

      const item = (await requestToPromise(itemStore.get(existing.itemId))) as ItemRecord | undefined;
      if (item && item.deletedAt === null) {
        const allEntries = (await requestToPromise(entryStore.getAll())) as EntryRecord[];
        const activeEntries = allEntries.filter(
          (e) => e.itemId === item.id && e.deletedAt === null,
        );
        itemStore.put(deriveItemVerdictFromEntries(item, activeEntries, now));
      }

      return updated;
    });
  }

  async function getPendingOwnershipCheckIns(
    nowIso = new Date().toISOString(),
  ): Promise<Array<{ item: ItemRecord; milestone: '1_month' | '1_year' }>> {
    return withDb([STORES.collections, STORES.items, STORES.entries], 'readonly', async (tx) => {
      const cols = (await requestToPromise(
        tx.objectStore(STORES.collections).getAll(),
      )) as CollectionRecord[];
      const owned = cols.find((c) => c.slug === 'things-i-own' && c.deletedAt === null);
      if (!owned) return [];

      const items = (await requestToPromise(tx.objectStore(STORES.items).getAll())) as ItemRecord[];
      const entries = (await requestToPromise(tx.objectStore(STORES.entries).getAll())) as EntryRecord[];

      const nowMs = Date.parse(nowIso);
      const dayMs = 24 * 60 * 60 * 1000;
      const results: Array<{ item: ItemRecord; milestone: '1_month' | '1_year' }> = [];

      for (const item of items) {
        if (item.collectionId !== owned.id || item.deletedAt !== null || item.status !== 'tried') {
          continue;
        }
        const rawPurchase =
          typeof item.attributes.purchaseDate === 'string' && item.attributes.purchaseDate
            ? item.attributes.purchaseDate
            : item.createdAt;
        const purchaseMs = Date.parse(rawPurchase);
        if (Number.isNaN(purchaseMs)) continue;

        const daysOwned = (nowMs - purchaseMs) / dayMs;
        if (daysOwned < 30) continue;

        const itemEntries = entries.filter((e) => e.itemId === item.id && e.deletedAt === null);
        const latestEntryMs = itemEntries.reduce(
          (max, e) => Math.max(max, Date.parse(e.visitedAt) || 0),
          purchaseMs,
        );

        const dismissed = item.attributes.checkInDismissedMilestone as string | undefined;
        if (daysOwned >= 365) {
          if (dismissed !== '1_year' && (latestEntryMs - purchaseMs) / dayMs < 365) {
            results.push({ item, milestone: '1_year' });
          }
        } else if (dismissed !== '1_month' && dismissed !== '1_year' && (latestEntryMs - purchaseMs) / dayMs < 30) {
          results.push({ item, milestone: '1_month' });
        }
      }

      return results;
    });
  }

  async function exportSyncSnapshot(): Promise<{
    collections: CollectionRecord[];
    items: ItemRecord[];
    entries: EntryRecord[];
    settings: SettingsRecord | null;
  }> {
    return withDb(
      [STORES.collections, STORES.items, STORES.entries, STORES.settings],
      'readonly',
      async (tx) => {
        const [collections, items, entries, settings] = await Promise.all([
          requestToPromise(tx.objectStore(STORES.collections).getAll()) as Promise<
            CollectionRecord[]
          >,
          requestToPromise(tx.objectStore(STORES.items).getAll()) as Promise<ItemRecord[]>,
          requestToPromise(tx.objectStore(STORES.entries).getAll()) as Promise<EntryRecord[]>,
          requestToPromise(tx.objectStore(STORES.settings).get('app-settings')) as Promise<
            SettingsRecord | undefined
          >,
        ]);
        return {
          collections,
          items,
          entries,
          settings: settings ?? null,
        };
      },
    );
  }

  async function applyRemoteSyncSnapshot(snapshot: {
    collections: CollectionRecord[];
    items: ItemRecord[];
    entries: EntryRecord[];
    settings: SettingsRecord | null;
  }): Promise<void> {
    await withDb(
      [STORES.collections, STORES.items, STORES.entries, STORES.settings],
      'readwrite',
      async (tx) => {
        const colStore = tx.objectStore(STORES.collections);
        const itemStore = tx.objectStore(STORES.items);
        const entryStore = tx.objectStore(STORES.entries);
        const settingsStore = tx.objectStore(STORES.settings);

        for (const col of snapshot.collections) {
          const existing = (await requestToPromise(colStore.get(col.id))) as
            | CollectionRecord
            | undefined;
          if (!existing || col.updatedAt > existing.updatedAt) {
            colStore.put(col);
          }
        }

        for (const item of snapshot.items) {
          const existing = (await requestToPromise(itemStore.get(item.id))) as
            | ItemRecord
            | undefined;
          if (!existing || item.updatedAt > existing.updatedAt) {
            itemStore.put(item);
          }
        }

        for (const entry of snapshot.entries) {
          const existing = (await requestToPromise(entryStore.get(entry.id))) as
            | EntryRecord
            | undefined;
          if (!existing || entry.updatedAt > existing.updatedAt) {
            entryStore.put(entry);
          }
        }

        if (snapshot.settings) {
          const existing = (await requestToPromise(settingsStore.get('app-settings'))) as
            | SettingsRecord
            | undefined;
          if (!existing || snapshot.settings.updatedAt > existing.updatedAt) {
            settingsStore.put(snapshot.settings);
          }
        }
      },
    );
  }

  async function eraseAllData(): Promise<void> {
    await withDb(
      [STORES.collections, STORES.items, STORES.entries, STORES.settings],
      'readwrite',
      async (tx) => {
        tx.objectStore(STORES.collections).clear();
        tx.objectStore(STORES.items).clear();
        tx.objectStore(STORES.entries).clear();
        tx.objectStore(STORES.settings).clear();
      },
    );
  }

  return {
    dbName,
    ensureBuiltInCollections,
    listCollections,
    getCollection,
    getCollectionBySlug,
    createCustomCollection,
    updateCustomCollection,
    deleteCollection,
    getItem,
    listItemsByCollection,
    listAllItems,
    listAllEntries,
    listRecentEntries,
    findMatchingItems,
    createWantToTryItem,
    createTriedItemWithEntry,
    promoteWantToTryItem,
    updateItem,
    addEntry,
    updateEntry,
    listEntriesForItem,
    setManualVerdictOverride,
    getPendingOwnershipCheckIns,
    deleteItem,
    deleteEntry,
    undo,
    clearSampleData,
    getSettings,
    updateSettings,
    exportSyncSnapshot,
    applyRemoteSyncSnapshot,
    eraseAllData,
  };
}

export type NotebookStore = ReturnType<typeof createNotebookStore>;
