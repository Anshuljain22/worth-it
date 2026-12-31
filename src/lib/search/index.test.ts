import { describe, expect, it } from 'vitest';
import type { EntryRecord, ItemRecord } from '@/lib/schemas/notebook';
import { filterAndSortItems, searchDishes, searchNotebook } from './index';

function makeItem(overrides: Partial<ItemRecord>): ItemRecord {
  return {
    id: 'item-1',
    collectionId: 'builtin-restaurants',
    name: 'Zaika Kitchen',
    normalizedName: 'zaika kitchen',
    area: 'Indiranagar',
    coordinates: null,
    status: 'tried',
    recommendedBy: '',
    recommendedNote: '',
    manualVerdictOverride: null,
    overallVerdict: 'go',
    overallScore: 9,
    attributes: { priceForTwo: { amount: 600, currency: 'INR' } },
    tags: ['family', 'north-indian'],
    isSample: false,
    createdAt: '2026-12-01T00:00:00.000Z',
    updatedAt: '2026-12-20T00:00:00.000Z',
    deletedAt: null,
    ...overrides,
  };
}

function makeEntry(overrides: Partial<EntryRecord>): EntryRecord {
  return {
    id: 'entry-1',
    itemId: 'item-1',
    visitedAt: '2026-12-20T12:00:00.000Z',
    verdict: 'go',
    reason: 'Great butter chicken',
    score: 9,
    pricePaid: { amount: 600, currency: 'INR', coverage: 'for two' },
    whoWith: 'Family',
    notes: 'Fast service',
    subItems: [
      { id: 'd1', name: 'Butter Chicken', verdict: 'order_again', note: 'Smoky' },
      { id: 'd2', name: 'Garlic Naan', verdict: 'skip', note: 'Chewy' },
    ],
    photos: [],
    tags: ['family'],
    isSample: false,
    createdAt: '2026-12-20T12:00:00.000Z',
    updatedAt: '2026-12-20T12:00:00.000Z',
    deletedAt: null,
    ...overrides,
  };
}

describe('in-browser search and filtering', () => {
  it('filters by verdict, want_to_try status, tag, text query across dishes/notes, and sorts by price', () => {
    const items = [
      makeItem({ id: 'i1', name: 'Zaika Kitchen', overallVerdict: 'go', attributes: { priceForTwo: { amount: 600, currency: 'INR' } } }),
      makeItem({ id: 'i2', name: 'Pricey Bistro', normalizedName: 'pricey bistro', overallVerdict: 'maybe', tags: ['date-night'], attributes: { priceForTwo: { amount: 2200, currency: 'INR' } } }),
      makeItem({ id: 'i3', name: 'Sagar Dosa', normalizedName: 'sagar dosa', status: 'want_to_try', overallVerdict: null, tags: ['breakfast'] }),
    ];
    const entries = [
      makeEntry({ id: 'e1', itemId: 'i1' }),
      makeEntry({
        id: 'e2',
        itemId: 'i2',
        verdict: 'maybe',
        pricePaid: null,
        reason: 'Good truffle fries',
        subItems: [{ id: 'd3', name: 'Truffle Fries', verdict: 'order_again', note: '' }],
      }),
    ];

    expect(filterAndSortItems(items, entries, { status: 'want_to_try' }).map((i) => i.id)).toEqual(['i3']);
    expect(filterAndSortItems(items, entries, { verdict: 'go' }).map((i) => i.id)).toEqual(['i1']);
    expect(filterAndSortItems(items, entries, { tag: 'date-night' }).map((i) => i.id)).toEqual(['i2']);
    expect(filterAndSortItems(items, entries, { query: 'truffle' }).map((i) => i.id)).toEqual(['i2']);
    expect(filterAndSortItems(items, entries, { sort: 'price_desc' }).map((i) => i.id)).toEqual(['i2', 'i1', 'i3']);
  });

  it('finds dishes whose latest verdict at each restaurant is order_again', () => {
    const items = [
      makeItem({ id: 'i1', name: 'Zaika Kitchen' }),
      makeItem({ id: 'i2', name: 'Spice Route', normalizedName: 'spice route' }),
    ];
    const entries = [
      // Zaika visit 1 had Butter Chicken order_again, visit 2 changed it to skip
      makeEntry({
        id: 'e1',
        itemId: 'i1',
        visitedAt: '2026-12-01T12:00:00.000Z',
        subItems: [{ id: 'd1', name: 'Butter Chicken', verdict: 'order_again', note: 'Great' }],
      }),
      makeEntry({
        id: 'e2',
        itemId: 'i1',
        visitedAt: '2026-12-20T12:00:00.000Z',
        subItems: [{ id: 'd2', name: 'Butter Chicken', verdict: 'skip', note: 'Too sweet now' }],
      }),
      // Spice Route still has Butter Chicken order_again
      makeEntry({
        id: 'e3',
        itemId: 'i2',
        visitedAt: '2026-12-18T12:00:00.000Z',
        pricePaid: { amount: 850, currency: 'INR', coverage: 'for two' },
        subItems: [{ id: 'd3', name: 'Butter Chicken', verdict: 'order_again', note: 'Tandoori style' }],
      }),
    ];

    const matches = searchDishes(items, entries, 'butter chicken');
    expect(matches).toHaveLength(1);
    expect(matches[0]?.item.name).toBe('Spice Route');
    expect(matches[0]?.dishNote).toBe('Tandoori style');
  });

  it('filters 3,000 entries quickly within performance budget', () => {
    const items: ItemRecord[] = [];
    const entries: EntryRecord[] = [];
    for (let idx = 0; idx < 3000; idx++) {
      const id = `item-${idx}`;
      items.push(makeItem({ id, name: `Spot ${idx}`, normalizedName: `spot ${idx}`, area: idx % 2 === 0 ? 'Indiranagar' : 'Koramangala' }));
      entries.push(makeEntry({ id: `e-${idx}`, itemId: id, reason: idx === 2999 ? 'Unique mango lassi' : 'Standard meal' }));
    }

    const start = performance.now();
    const results = searchNotebook(items, entries, 'mango lassi');
    const elapsedMs = performance.now() - start;

    expect(results).toHaveLength(1);
    expect(results[0]?.id).toBe('item-2999');
    expect(elapsedMs).toBeLessThan(200);
  });
});
