import {
  normalizeItemName,
  type EntryRecord,
  type ItemRecord,
  type ItemStatus,
  type PriceValue,
  type Verdict,
} from '@/lib/schemas/notebook';

export type SortOption = 'recent' | 'verdict' | 'price_asc' | 'price_desc';

export interface CollectionFilterInput {
  query?: string;
  verdict?: Verdict | 'all';
  status?: ItemStatus | 'all';
  tag?: string;
  sort?: SortOption;
}

export interface DishSearchResult {
  item: ItemRecord;
  dishName: string;
  dishNote: string;
  visitedAt: string;
  pricePaid: PriceValue | null;
}

const VERDICT_RANK: Record<Verdict, number> = {
  go: 0,
  maybe: 1,
  skip: 2,
};

function buildEntriesByItem(entries: EntryRecord[]): Map<string, EntryRecord[]> {
  const map = new Map<string, EntryRecord[]>();
  for (const entry of entries) {
    if (entry.deletedAt !== null) continue;
    const list = map.get(entry.itemId);
    if (list) {
      list.push(entry);
    } else {
      map.set(entry.itemId, [entry]);
    }
  }
  for (const list of map.values()) {
    list.sort((a, b) => b.visitedAt.localeCompare(a.visitedAt) || b.createdAt.localeCompare(a.createdAt));
  }
  return map;
}

export function extractComparablePrice(item: ItemRecord, itemEntries: EntryRecord[]): number | null {
  for (const entry of itemEntries) {
    if (entry.pricePaid && typeof entry.pricePaid.amount === 'number') {
      return entry.pricePaid.amount;
    }
  }
  for (const key of ['priceForTwo', 'price', 'entryCost']) {
    const val = item.attributes[key] as { amount?: unknown } | undefined;
    if (val && typeof val.amount === 'number') {
      return val.amount;
    }
  }
  return null;
}

function buildSearchText(item: ItemRecord, itemEntries: EntryRecord[]): string {
  const parts: string[] = [
    item.name,
    item.area,
    item.recommendedBy,
    item.recommendedNote,
    ...item.tags,
    ...Object.values(item.attributes).map((v) =>
      typeof v === 'string' ? v : Array.isArray(v) ? v.join(' ') : '',
    ),
  ];

  for (const entry of itemEntries) {
    parts.push(entry.reason, entry.notes, entry.whoWith, ...entry.tags);
    for (const sub of entry.subItems) {
      parts.push(sub.name, sub.note);
    }
  }

  return parts.join(' ').toLowerCase();
}

export function searchNotebook(
  items: ItemRecord[],
  entries: EntryRecord[],
  query: string,
): ItemRecord[] {
  const trimmed = query.trim().toLowerCase();
  if (!trimmed) return items.filter((i) => i.deletedAt === null);

  const tokens = trimmed.split(/\s+/).filter(Boolean);
  const byItem = buildEntriesByItem(entries);

  return items.filter((item) => {
    if (item.deletedAt !== null) return false;
    const haystack = buildSearchText(item, byItem.get(item.id) ?? []);
    return tokens.every((t) => haystack.includes(t));
  });
}

export function filterAndSortItems(
  items: ItemRecord[],
  entries: EntryRecord[],
  filter: CollectionFilterInput = {},
): ItemRecord[] {
  const byItem = buildEntriesByItem(entries);
  const trimmedQuery = (filter.query ?? '').trim().toLowerCase();
  const queryTokens = trimmedQuery ? trimmedQuery.split(/\s+/).filter(Boolean) : [];
  const normalizedTag = filter.tag?.trim().toLowerCase() ?? '';

  const filtered = items.filter((item) => {
    if (item.deletedAt !== null) return false;
    if (filter.status && filter.status !== 'all' && item.status !== filter.status) {
      return false;
    }
    if (filter.verdict && filter.verdict !== 'all') {
      if (item.status !== 'tried' || item.overallVerdict !== filter.verdict) {
        return false;
      }
    }
    const itemEntries = byItem.get(item.id) ?? [];
    if (normalizedTag) {
      const hasTag =
        item.tags.some((t) => t.toLowerCase() === normalizedTag) ||
        itemEntries.some((e) => e.tags.some((t) => t.toLowerCase() === normalizedTag));
      if (!hasTag) return false;
    }
    if (queryTokens.length > 0) {
      const haystack = buildSearchText(item, itemEntries);
      if (!queryTokens.every((t) => haystack.includes(t))) return false;
    }
    return true;
  });

  const sort = filter.sort ?? 'recent';
  return [...filtered].sort((a, b) => {
    const aEntries = byItem.get(a.id) ?? [];
    const bEntries = byItem.get(b.id) ?? [];

    if (sort === 'verdict') {
      const aRank = a.overallVerdict ? VERDICT_RANK[a.overallVerdict] : 3;
      const bRank = b.overallVerdict ? VERDICT_RANK[b.overallVerdict] : 3;
      if (aRank !== bRank) return aRank - bRank;
    }

    if (sort === 'price_asc' || sort === 'price_desc') {
      const aPrice = extractComparablePrice(a, aEntries);
      const bPrice = extractComparablePrice(b, bEntries);
      if (aPrice === null && bPrice === null) return 0;
      if (aPrice === null) return 1;
      if (bPrice === null) return -1;
      if (aPrice !== bPrice) {
        return sort === 'price_asc' ? aPrice - bPrice : bPrice - aPrice;
      }
    }

    const aDate = aEntries[0]?.visitedAt ?? a.updatedAt;
    const bDate = bEntries[0]?.visitedAt ?? b.updatedAt;
    return bDate.localeCompare(aDate);
  });
}

export function searchDishes(
  items: ItemRecord[],
  entries: EntryRecord[],
  dishQuery: string,
): DishSearchResult[] {
  const normalizedQuery = normalizeItemName(dishQuery);
  if (!normalizedQuery) return [];

  const byItem = buildEntriesByItem(entries);
  const results: DishSearchResult[] = [];

  for (const item of items) {
    if (item.deletedAt !== null || item.status !== 'tried') continue;
    const itemEntries = byItem.get(item.id) ?? [];

    // Latest verdict per normalized dish name (entries are already sorted latest first)
    const latestDishState = new Map<
      string,
      { name: string; verdict: string; note: string; visitedAt: string; pricePaid: PriceValue | null }
    >();

    for (const entry of itemEntries) {
      for (const sub of entry.subItems) {
        const key = normalizeItemName(sub.name);
        if (!key || latestDishState.has(key)) continue;
        latestDishState.set(key, {
          name: sub.name,
          verdict: sub.verdict,
          note: sub.note,
          visitedAt: entry.visitedAt,
          pricePaid: entry.pricePaid,
        });
      }
    }

    for (const [key, info] of latestDishState.entries()) {
      if (info.verdict === 'order_again' && key.includes(normalizedQuery)) {
        results.push({
          item,
          dishName: info.name,
          dishNote: info.note,
          visitedAt: info.visitedAt,
          pricePaid: info.pricePaid,
        });
      }
    }
  }

  return results.sort((a, b) => b.visitedAt.localeCompare(a.visitedAt));
}
