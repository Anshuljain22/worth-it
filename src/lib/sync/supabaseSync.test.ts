import { IDBFactory } from 'fake-indexeddb';
import { describe, expect, it } from 'vitest';
import { createNotebookStore } from '@/lib/db/notebookDb';
import { seedSampleNotebook } from '@/lib/db/sampleSeeder';
import {
  syncWithRemoteAdapter,
  type RemoteSyncAdapter,
  type RemoteUserSnapshot,
} from './supabaseSync';

function createMemoryRemote(initial?: Partial<RemoteUserSnapshot>): RemoteSyncAdapter & {
  state: RemoteUserSnapshot;
} {
  const state: RemoteUserSnapshot = {
    collections: initial?.collections ?? [],
    items: initial?.items ?? [],
    entries: initial?.entries ?? [],
    settings: initial?.settings ?? null,
  };

  return {
    state,
    async pullAll() {
      return {
        collections: [...state.collections],
        items: [...state.items],
        entries: [...state.entries],
        settings: state.settings ? { ...state.settings } : null,
      };
    },
    async upsertCollections(rows) {
      for (const row of rows) {
        const idx = state.collections.findIndex((r) => r.id === row.id);
        if (idx >= 0) state.collections[idx] = row;
        else state.collections.push(row);
      }
    },
    async upsertItems(rows) {
      for (const row of rows) {
        const idx = state.items.findIndex((r) => r.id === row.id);
        if (idx >= 0) state.items[idx] = row;
        else state.items.push(row);
      }
    },
    async upsertEntries(rows) {
      for (const row of rows) {
        const idx = state.entries.findIndex((r) => r.id === row.id);
        if (idx >= 0) state.entries[idx] = row;
        else state.entries.push(row);
      }
    },
    async upsertSettings(row) {
      state.settings = row;
    },
  };
}

describe('Supabase cross-device sync engine', () => {
  it('pushes real items from laptop and pulls them onto phone while skipping isSample records', async () => {
    const remote = createMemoryRemote();

    // Laptop store with sample data + 1 real item
    const laptopStore = createNotebookStore({
      idb: new IDBFactory(),
      dbName: 'laptop-sync-test',
    });
    await seedSampleNotebook(laptopStore);
    const restaurants = (await laptopStore.listCollections()).find(
      (c) => c.slug === 'restaurants',
    )!;
    const { item: realLaptopItem } = await laptopStore.createTriedItemWithEntry({
      collectionId: restaurants.id,
      name: 'Brik Oven',
      area: 'Church Street',
      entry: {
        visitedAt: '2026-12-30T19:00:00.000Z',
        verdict: 'go',
        reason: 'Wood-fired pepperoni pizza',
      },
    });

    const laptopRes = await syncWithRemoteAdapter(laptopStore, remote);
    expect(laptopRes.pushedItems).toBe(1);
    expect(remote.state.items.map((i) => i.id)).toEqual([realLaptopItem.id]);

    // Phone store starts fresh with its own sample data, then syncs
    const phoneStore = createNotebookStore({
      idb: new IDBFactory(),
      dbName: 'phone-sync-test',
    });
    await seedSampleNotebook(phoneStore);

    const phoneRes = await syncWithRemoteAdapter(phoneStore, remote);
    expect(phoneRes.pulledItems).toBe(1);

    const phoneItems = await phoneStore.listItemsByCollection(restaurants.id);
    expect(phoneItems.some((i) => i.id === realLaptopItem.id && i.name === 'Brik Oven')).toBe(true);
  });

  it('propagates soft-delete tombstones across devices using updatedAt last-write-wins', async () => {
    const remote = createMemoryRemote();

    const laptopStore = createNotebookStore({
      idb: new IDBFactory(),
      dbName: 'laptop-delete-sync',
    });
    await laptopStore.ensureBuiltInCollections();
    const restaurants = (await laptopStore.listCollections()).find(
      (c) => c.slug === 'restaurants',
    )!;
    const { item } = await laptopStore.createTriedItemWithEntry({
      collectionId: restaurants.id,
      name: 'Temp Cafe',
      entry: { verdict: 'maybe', reason: 'Okay' },
    });
    await syncWithRemoteAdapter(laptopStore, remote);

    // Phone pulls the item
    const phoneStore = createNotebookStore({
      idb: new IDBFactory(),
      dbName: 'phone-delete-sync',
    });
    await phoneStore.ensureBuiltInCollections();
    await syncWithRemoteAdapter(phoneStore, remote);
    expect(await phoneStore.getItem(item.id)).not.toBeNull();

    // Laptop deletes it and syncs tombstone
    await new Promise((r) => setTimeout(r, 15));
    await laptopStore.deleteItem(item.id);
    await syncWithRemoteAdapter(laptopStore, remote);

    // Phone syncs and sees item deleted
    await syncWithRemoteAdapter(phoneStore, remote);
    expect(await phoneStore.getItem(item.id)).toBeNull();
  });
});
