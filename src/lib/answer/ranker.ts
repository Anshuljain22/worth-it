import { extractComparablePrice } from '@/lib/search';
import type { EntryRecord, ItemRecord } from '@/lib/schemas/notebook';

export interface AnswerQuery {
  collectionId?: string;
  tags?: string[];
  vibe?: string;
  maxBudget?: number | null;
  area?: string;
}

export interface AnswerPick {
  item: ItemRecord;
  score: number;
  reasons: string[];
  latestReason: string;
  latestVisitedAt: string | null;
  priceAmount: number | null;
  orderAgainDishes: string[];
}

export function rankAnswerPicks(params: {
  items: ItemRecord[];
  entries: EntryRecord[];
  query: AnswerQuery;
  nowIso?: string;
}): AnswerPick[] {
  const { items, entries, query, nowIso = new Date().toISOString() } = params;
  const nowMs = Date.parse(nowIso);
  const dayMs = 24 * 60 * 60 * 1000;

  const entriesByItem = new Map<string, EntryRecord[]>();
  for (const entry of entries) {
    if (entry.deletedAt !== null) continue;
    const list = entriesByItem.get(entry.itemId);
    if (list) list.push(entry);
    else entriesByItem.set(entry.itemId, [entry]);
  }
  for (const list of entriesByItem.values()) {
    list.sort((a, b) => b.visitedAt.localeCompare(a.visitedAt) || b.createdAt.localeCompare(a.createdAt));
  }

  const queryTags = [
    ...(query.tags ?? []),
    ...(query.vibe ? query.vibe.split(/[\s,]+/) : []),
  ]
    .map((t) => t.trim().toLowerCase())
    .filter(Boolean);
  const targetArea = (query.area ?? '').trim().toLowerCase();

  const scoreTier = (verdictTier: 'go' | 'maybe'): AnswerPick[] => {
    const scored: AnswerPick[] = [];

    for (const item of items) {
      if (item.deletedAt !== null || item.status !== 'tried') continue;
      if (item.overallVerdict !== verdictTier) continue;
      if (query.collectionId && item.collectionId !== query.collectionId) continue;
      if (targetArea && !item.area.toLowerCase().includes(targetArea)) continue;

      const itemEntries = entriesByItem.get(item.id) ?? [];
      const latest = itemEntries[0] ?? null;
      const priceAmount = extractComparablePrice(item, itemEntries);

      if (
        query.maxBudget !== undefined &&
        query.maxBudget !== null &&
        priceAmount !== null &&
        priceAmount > query.maxBudget
      ) {
        continue;
      }

      let rankScore = verdictTier === 'go' ? 100 : 40;
      const reasons: string[] = [];

      if (verdictTier === 'maybe') {
        reasons.push('Fallback Maybe verdict');
      } else {
        reasons.push('Verdict: Go');
      }

      const itemTagSet = new Set([
        ...item.tags.map((t) => t.toLowerCase()),
        ...itemEntries.flatMap((e) => e.tags.map((t) => t.toLowerCase())),
      ]);
      const matchedTags = queryTags.filter((t) => itemTagSet.has(t));
      if (matchedTags.length > 0) {
        rankScore += matchedTags.length * 18;
        reasons.push(`Matches ${matchedTags.join(', ')}`);
      } else if (queryTags.length > 0) {
        // Check text vibe match in reason/notes
        const text = `${latest?.reason ?? ''} ${latest?.notes ?? ''}`.toLowerCase();
        const textMatches = queryTags.filter((t) => text.includes(t));
        if (textMatches.length > 0) {
          rankScore += textMatches.length * 10;
          reasons.push(`Notes mention ${textMatches.join(', ')}`);
        }
      }

      if (query.maxBudget && priceAmount !== null) {
        rankScore += 10;
        reasons.push(`Within ₹${query.maxBudget} budget (₹${priceAmount})`);
      }

      // Gentle boost for places not visited recently (capped at +15)
      if (latest) {
        const daysSince = Math.max(0, (nowMs - Date.parse(latest.visitedAt)) / dayMs);
        const recencyBoost = Math.min(15, Math.floor(daysSince / 7) * 1.5);
        rankScore += recencyBoost;
        if (daysSince >= 30) {
          reasons.push(`Not visited in ${Math.floor(daysSince / 30)}+ mo`);
        }
      }

      // Latest order_again dishes & strength of reason
      const orderAgainDishes: string[] = [];
      const seenDish = new Set<string>();
      for (const entry of itemEntries) {
        for (const sub of entry.subItems) {
          const key = sub.name.trim().toLowerCase();
          if (seenDish.has(key)) continue;
          seenDish.add(key);
          if (sub.verdict === 'order_again') {
            orderAgainDishes.push(sub.name);
          }
        }
      }

      if (latest?.reason.trim()) {
        rankScore += 6;
      }
      rankScore += Math.min(10, orderAgainDishes.length * 3);
      if (item.overallScore) {
        rankScore += item.overallScore * 0.5;
      }

      scored.push({
        item,
        score: rankScore,
        reasons,
        latestReason: latest?.reason ?? '',
        latestVisitedAt: latest?.visitedAt ?? null,
        priceAmount,
        orderAgainDishes,
      });
    }

    return scored.sort((a, b) => b.score - a.score || a.item.name.localeCompare(b.item.name));
  };

  const goPicks = scoreTier('go');
  if (goPicks.length >= 3) {
    return goPicks.slice(0, 3);
  }
  const maybePicks = scoreTier('maybe');
  return [...goPicks, ...maybePicks].slice(0, 3);
}

export function pickForUs(
  picks: AnswerPick[],
  rng: () => number = Math.random,
): AnswerPick | null {
  if (picks.length === 0) return null;
  const top = picks.slice(0, 3);
  const idx = Math.min(top.length - 1, Math.floor(rng() * top.length));
  return top[idx] ?? null;
}
