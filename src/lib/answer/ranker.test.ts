import { describe, expect, it } from 'vitest';
import type { EntryRecord, ItemRecord } from '@/lib/schemas/notebook';
import { pickForUs, rankAnswerPicks } from './ranker';

function item(overrides: Partial<ItemRecord>): ItemRecord {
  return {
    id: 'i1',
    collectionId: 'builtin-restaurants',
    name: 'Spot',
    normalizedName: 'spot',
    area: 'Indiranagar',
    coordinates: null,
    status: 'tried',
    recommendedBy: '',
    recommendedNote: '',
    manualVerdictOverride: null,
    overallVerdict: 'go',
    overallScore: 8,
    attributes: {},
    tags: [],
    isSample: false,
    createdAt: '2026-10-01T00:00:00.000Z',
    updatedAt: '2026-10-01T00:00:00.000Z',
    deletedAt: null,
    ...overrides,
  };
}

function entry(overrides: Partial<EntryRecord>): EntryRecord {
  return {
    id: 'e1',
    itemId: 'i1',
    visitedAt: '2026-11-01T00:00:00.000Z',
    verdict: 'go',
    reason: 'Consistent quality',
    score: 8,
    pricePaid: { amount: 700, currency: 'INR', coverage: 'for two' },
    whoWith: '',
    notes: '',
    subItems: [],
    photos: [],
    tags: [],
    isSample: false,
    createdAt: '2026-11-01T00:00:00.000Z',
    updatedAt: '2026-11-01T00:00:00.000Z',
    deletedAt: null,
    ...overrides,
  };
}

describe('Answer mode deterministic ranker', () => {
  it('excludes want_to_try and skip items, prioritizes go over maybe, and explains why matched', () => {
    const items = [
      item({ id: 'skip-1', name: 'Skip Spot', overallVerdict: 'skip' }),
      item({ id: 'wtt-1', name: 'Wishlist Spot', status: 'want_to_try', overallVerdict: null }),
      item({ id: 'maybe-1', name: 'Maybe Spot', overallVerdict: 'maybe', tags: ['date-night'] }),
      item({
        id: 'go-1',
        name: 'Zaika',
        overallVerdict: 'go',
        tags: ['date-night', 'cozy'],
        overallScore: 9,
      }),
      item({
        id: 'go-2',
        name: 'Noodle Bar',
        overallVerdict: 'go',
        tags: ['quick-bite'],
        overallScore: 8,
      }),
    ];
    const entries = [
      entry({ id: 'em', itemId: 'maybe-1', verdict: 'maybe', reason: 'Okay pasta' }),
      entry({
        id: 'eg1',
        itemId: 'go-1',
        verdict: 'go',
        reason: 'Warm lighting and rich curries',
        pricePaid: { amount: 900, currency: 'INR' },
        subItems: [{ id: 'd1', name: 'Dal Makhani', verdict: 'order_again', note: '' }],
      }),
      entry({
        id: 'eg2',
        itemId: 'go-2',
        verdict: 'go',
        reason: 'Fast bowls',
        pricePaid: { amount: 500, currency: 'INR' },
      }),
    ];

    const picks = rankAnswerPicks({
      items,
      entries,
      query: {
        collectionId: 'builtin-restaurants',
        tags: ['date-night'],
        maxBudget: 1000,
        area: 'Indiranagar',
      },
      nowIso: '2026-12-31T00:00:00.000Z',
    });

    expect(picks).toHaveLength(3);
    expect(picks[0]?.item.id).toBe('go-1');
    expect(picks[0]?.orderAgainDishes).toEqual(['Dal Makhani']);
    expect(picks[0]?.reasons.some((r) => /date-night/i.test(r))).toBe(true);
    expect(picks.some((p) => p.item.id === 'skip-1' || p.item.id === 'wtt-1')).toBe(false);
    // Maybe appears only as fallback because only 2 Go items matched
    expect(picks[2]?.item.id).toBe('maybe-1');
  });

  it('gives a gentle recency boost to places not visited recently and picks randomly among top 3', () => {
    const items = [
      item({ id: 'recent', name: 'Visited Yesterday', tags: ['dinner'] }),
      item({ id: 'older', name: 'Visited 3 Months Ago', tags: ['dinner'] }),
    ];
    const entries = [
      entry({ id: 'er', itemId: 'recent', visitedAt: '2026-12-30T00:00:00.000Z' }),
      entry({ id: 'eo', itemId: 'older', visitedAt: '2026-09-20T00:00:00.000Z' }),
    ];

    const picks = rankAnswerPicks({
      items,
      entries,
      query: { tags: ['dinner'] },
      nowIso: '2026-12-31T00:00:00.000Z',
    });

    expect(picks[0]?.item.id).toBe('older');
    expect(pickForUs(picks, () => 0)?.item.id).toBe('older');
    expect(pickForUs(picks, () => 0.99)?.item.id).toBe('recent');
  });
});
