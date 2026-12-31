import { IDBFactory } from 'fake-indexeddb';
import { describe, expect, it } from 'vitest';
import { createNotebookStore, DB_VERSION, openNotebookDatabase } from './notebookDb';
import { seedSampleNotebook } from './sampleSeeder';

function createIsolatedStore(name = 'worth-it-test') {
  const idb = new IDBFactory();
  return createNotebookStore({ idb, dbName: name });
}

describe('IndexedDB migrations', () => {
  it('migrates a v1 database with legacy records cleanly to current schema version', async () => {
    const idb = new IDBFactory();
    const dbName = 'worth-it-migration-test';

    // Simulate an older v1 database before want_to_try, soft-delete, and nullable coordinates
    await new Promise<void>((resolve, reject) => {
      const req = idb.open(dbName, 1);
      req.onupgradeneeded = () => {
        const db = req.result;
        db.createObjectStore('collections', { keyPath: 'id' });
        db.createObjectStore('items', { keyPath: 'id' });
        db.createObjectStore('entries', { keyPath: 'id' });
        db.createObjectStore('settings', { keyPath: 'id' });
      };
      req.onsuccess = () => {
        const db = req.result;
        const tx = db.transaction(['collections', 'items', 'entries'], 'readwrite');
        tx.objectStore('collections').put({
          id: 'col-1',
          slug: 'restaurants',
          name: 'Restaurants',
          isBuiltIn: true,
          labelKind: 'receipt',
          fields: [],
          createdAt: '2026-01-01T00:00:00.000Z',
          updatedAt: '2026-01-01T00:00:00.000Z',
        });
        tx.objectStore('items').put({
          id: 'item-1',
          collectionId: 'col-1',
          name: 'Legacy Bistro',
          area: 'Indiranagar',
          overallVerdict: 'go',
          attributes: {},
          tags: ['dinner'],
          createdAt: '2026-01-02T00:00:00.000Z',
          updatedAt: '2026-01-02T00:00:00.000Z',
        });
        tx.objectStore('entries').put({
          id: 'entry-1',
          itemId: 'item-1',
          visitedAt: '2026-01-02T00:00:00.000Z',
          verdict: 'go',
          reason: 'Great pasta',
          notes: '',
          subItems: [],
          tags: [],
          createdAt: '2026-01-02T00:00:00.000Z',
          updatedAt: '2026-01-02T00:00:00.000Z',
        });
        tx.oncomplete = () => {
          db.close();
          resolve();
        };
        tx.onerror = () => reject(tx.error);
      };
      req.onerror = () => reject(req.error);
    });

    const migratedDb = await openNotebookDatabase({ idb, dbName });
    expect(migratedDb.version).toBe(DB_VERSION);
    migratedDb.close();

    const store = createNotebookStore({ idb, dbName });
    const item = await store.getItem('item-1');
    expect(item).not.toBeNull();
    expect(item?.status).toBe('tried');
    expect(item?.deletedAt).toBeNull();
    expect(item?.coordinates).toBeNull();
    expect(item?.normalizedName).toBe('legacy bistro');
    expect(item?.isSample).toBe(false);

    const entries = await store.listEntriesForItem('item-1');
    expect(entries).toHaveLength(1);
    expect(entries[0]?.deletedAt).toBeNull();
  });
});

describe('collections CRUD and undo', () => {
  it('initializes built-in collections and supports creating, editing, deleting, and undoing custom collections', async () => {
    const store = createIsolatedStore();
    await store.ensureBuiltInCollections();

    const collections = await store.listCollections();
    expect(collections.filter((c) => c.isBuiltIn)).toHaveLength(5);

    const custom = await store.createCustomCollection({
      name: 'Board Games',
      labelKind: 'coaster',
      fields: [
        { key: 'players', label: 'Players', type: 'text' },
        { key: 'complexity', label: 'Weight', type: 'choice', options: ['Light', 'Medium', 'Heavy'] },
      ],
    });
    expect(custom.slug).toBe('board-games');
    expect(custom.isBuiltIn).toBe(false);

    const updated = await store.updateCustomCollection(custom.id, {
      name: 'Tabletop Games',
      fields: [
        { key: 'players', label: 'Player Count', type: 'text' },
        { key: 'playtime', label: 'Minutes', type: 'number' },
      ],
    });
    expect(updated.name).toBe('Tabletop Games');
    expect(updated.fields).toHaveLength(2);

    const undoToken = await store.deleteCollection(custom.id);
    expect(await store.listCollections()).toHaveLength(5);

    await store.undo(undoToken);
    const restored = await store.listCollections();
    expect(restored).toHaveLength(6);
    expect(restored.find((c) => c.id === custom.id)?.name).toBe('Tabletop Games');
  });

  it('refuses to delete built-in collections', async () => {
    const store = createIsolatedStore();
    await store.ensureBuiltInCollections();
    const collections = await store.listCollections();
    const restaurants = collections.find((c) => c.slug === 'restaurants')!;

    await expect(store.deleteCollection(restaurants.id)).rejects.toThrow(/built-in/i);
  });
});

describe('items, entries, verdicts, want-to-try, and undo', () => {
  it('supports want_to_try creation and promotion to tried with verdict history and manual override', async () => {
    const store = createIsolatedStore();
    await store.ensureBuiltInCollections();
    const collections = await store.listCollections();
    const restaurants = collections.find((c) => c.slug === 'restaurants')!;

    const wishlistItem = await store.createWantToTryItem({
      collectionId: restaurants.id,
      name: 'MTR 1924',
      area: 'Lalbagh',
      recommendedBy: 'Rohan',
      recommendedNote: 'Must try the masala dosa before 9am',
      tags: ['breakfast'],
    });

    expect(wishlistItem.status).toBe('want_to_try');
    expect(wishlistItem.overallVerdict).toBeNull();
    expect(wishlistItem.recommendedBy).toBe('Rohan');

    // Promote want_to_try -> tried by logging the first visit
    const promoted = await store.promoteWantToTryItem(wishlistItem.id, {
      visitedAt: '2026-12-20T04:00:00.000Z',
      verdict: 'go',
      reason: 'Crisp ghee dosa and fast counter service',
      score: 9,
      pricePaid: { amount: 380, currency: 'INR', coverage: 'for two' },
      subItems: [{ name: 'Masala Dosa', verdict: 'order_again', note: 'Extra ghee' }],
    });

    expect(promoted.item.status).toBe('tried');
    expect(promoted.item.overallVerdict).toBe('go');
    expect(promoted.item.recommendedBy).toBe('Rohan');

    // Second visit changes latest verdict to maybe
    await store.addEntry({
      itemId: wishlistItem.id,
      visitedAt: '2026-12-28T05:00:00.000Z',
      verdict: 'maybe',
      reason: 'Long weekend wait',
    });

    let current = await store.getItem(wishlistItem.id);
    expect(current?.overallVerdict).toBe('maybe');

    // Manual override stays active until cleared, even after another entry
    await store.setManualVerdictOverride(wishlistItem.id, 'go');
    await store.addEntry({
      itemId: wishlistItem.id,
      visitedAt: '2026-12-30T05:00:00.000Z',
      verdict: 'skip',
      reason: 'Crowded',
    });

    current = await store.getItem(wishlistItem.id);
    expect(current?.overallVerdict).toBe('go');
    expect(current?.manualVerdictOverride).toBe('go');

    await store.setManualVerdictOverride(wishlistItem.id, null);
    current = await store.getItem(wishlistItem.id);
    expect(current?.overallVerdict).toBe('skip');
  });

  it('cascades soft delete of an item with entries and restores all via undo', async () => {
    const store = createIsolatedStore();
    await store.ensureBuiltInCollections();
    const restaurants = (await store.listCollections()).find((c) => c.slug === 'restaurants')!;

    const { item } = await store.createTriedItemWithEntry({
      collectionId: restaurants.id,
      name: 'Zaika',
      area: 'Koramangala',
      entry: {
        visitedAt: '2026-12-10T14:00:00.000Z',
        verdict: 'go',
        reason: 'Great butter chicken',
        pricePaid: { amount: 600, currency: 'INR', coverage: 'for two' },
        subItems: [
          { name: 'Butter Chicken', verdict: 'order_again', note: '' },
          { name: 'Garlic Naan', verdict: 'skip', note: 'Chewy' },
        ],
      },
    });

    const undoToken = await store.deleteItem(item.id);
    expect(await store.getItem(item.id)).toBeNull();
    expect(await store.listItemsByCollection(restaurants.id)).toHaveLength(0);
    expect(await store.listEntriesForItem(item.id)).toHaveLength(0);

    await store.undo(undoToken);
    expect(await store.getItem(item.id)).not.toBeNull();
    expect(await store.listEntriesForItem(item.id)).toHaveLength(1);
  });
});

describe('sample seeder and settings', () => {
  it('seeds synthetic sample data and clears only sample records without deleting user entries', async () => {
    const store = createIsolatedStore();
    await seedSampleNotebook(store);

    const collections = await store.listCollections();
    expect(collections).toHaveLength(5);

    const restaurants = collections.find((c) => c.slug === 'restaurants')!;
    const sampleItems = await store.listItemsByCollection(restaurants.id);
    expect(sampleItems.length).toBeGreaterThan(0);
    expect(sampleItems.every((i) => i.isSample)).toBe(true);

    // User adds a real item
    const { item: realItem } = await store.createTriedItemWithEntry({
      collectionId: restaurants.id,
      name: 'My Real Spot',
      area: 'HSR',
      entry: {
        visitedAt: '2026-12-31T06:00:00.000Z',
        verdict: 'go',
        reason: 'Personal favorite',
      },
    });

    await store.clearSampleData();

    const remaining = await store.listItemsByCollection(restaurants.id);
    expect(remaining.map((i) => i.id)).toEqual([realItem.id]);
  });

  it('does not create duplicate sample items when seedSampleNotebook runs concurrently', async () => {
    const store = createIsolatedStore('worth-it-concurrent-seed');
    await Promise.all([seedSampleNotebook(store), seedSampleNotebook(store)]);

    const collections = await store.listCollections();
    const restaurants = collections.find((c) => c.slug === 'restaurants')!;
    const restaurantItems = await store.listItemsByCollection(restaurants.id);

    expect(restaurantItems).toHaveLength(2); // 1 tried (Zaika Kitchen) + 1 want_to_try (Sagar Dosa Corner)
  });

  it('stores settings with INR default and erases all data cleanly', async () => {
    const store = createIsolatedStore();
    const defaults = await store.getSettings();
    expect(defaults.currency).toBe('INR');
    expect(defaults.theme).toBe('system');

    await store.updateSettings({ defaultArea: 'Indiranagar', theme: 'dark' });
    expect((await store.getSettings()).defaultArea).toBe('Indiranagar');

    await seedSampleNotebook(store);
    await store.eraseAllData();

    expect(await store.listCollections()).toHaveLength(0);
    expect((await store.getSettings()).defaultArea).toBe('');
  });
});

describe('Phase 2 store helpers (matching, updates, recent entries, ownership check-ins)', () => {
  it('matches duplicate item names case-insensitively within a collection and updates entries safely', async () => {
    const store = createIsolatedStore();
    await store.ensureBuiltInCollections();
    const collections = await store.listCollections();
    const restaurants = collections.find((c) => c.slug === 'restaurants')!;

    const { item, entry } = await store.createTriedItemWithEntry({
      collectionId: restaurants.id,
      name: 'Zaika Kitchen',
      area: 'Indiranagar',
      entry: {
        visitedAt: '2026-12-20T12:00:00.000Z',
        verdict: 'maybe',
        reason: 'Decent starters',
      },
    });

    const matches = await store.findMatchingItems(restaurants.id, 'zaika');
    expect(matches.map((m) => m.id)).toEqual([item.id]);

    const updatedEntry = await store.updateEntry(entry.id, {
      verdict: 'go',
      reason: 'Updated after second bite',
    });
    expect(updatedEntry.verdict).toBe('go');
    expect((await store.getItem(item.id))?.overallVerdict).toBe('go');

    const recent = await store.listRecentEntries(5);
    expect(recent).toHaveLength(1);
    expect(recent[0]?.item.id).toBe(item.id);
  });

  it('surfaces Things I Own items due for 1-month or 1-year check-ins', async () => {
    const store = createIsolatedStore();
    await store.ensureBuiltInCollections();
    const owned = (await store.listCollections()).find((c) => c.slug === 'things-i-own')!;

    const { item } = await store.createTriedItemWithEntry({
      collectionId: owned.id,
      name: 'Sony WH-1000XM5',
      attributes: { purchaseDate: '2026-11-01' },
      entry: {
        visitedAt: '2026-11-01T10:00:00.000Z',
        verdict: 'go',
        reason: 'Great ANC',
      },
    });

    const due = await store.getPendingOwnershipCheckIns('2026-12-31T00:00:00.000Z');
    expect(due).toHaveLength(1);
    expect(due[0]?.item.id).toBe(item.id);
    expect(due[0]?.milestone).toBe('1_month');
  });
});
