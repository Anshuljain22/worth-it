import type { SupabaseClient } from '@supabase/supabase-js';
import type { LabelKind } from '@/design/tokens';
import type { NotebookStore } from '@/lib/db/notebookDb';
import type {
  CollectionRecord,
  EntryRecord,
  FieldDefinition,
  ItemRecord,
  SettingsRecord,
} from '@/lib/schemas/notebook';

export interface RemoteUserSnapshot {
  collections: CollectionRecord[];
  items: ItemRecord[];
  entries: EntryRecord[];
  settings: SettingsRecord | null;
}

export interface RemoteSyncAdapter {
  pullAll(): Promise<RemoteUserSnapshot>;
  upsertCollections(rows: CollectionRecord[]): Promise<void>;
  upsertItems(rows: ItemRecord[]): Promise<void>;
  upsertEntries(rows: EntryRecord[]): Promise<void>;
  upsertSettings(row: SettingsRecord): Promise<void>;
}

export interface SyncResult {
  pushedCollections: number;
  pushedItems: number;
  pushedEntries: number;
  pulledCollections: number;
  pulledItems: number;
  pulledEntries: number;
}

interface RemoteCollectionRow {
  user_id: string;
  id: string;
  slug: string;
  name: string;
  is_built_in: boolean;
  label_kind: LabelKind;
  fields: FieldDefinition[];
  created_at: string;
  updated_at: string;
  deleted_at: string | null;
}

interface RemoteItemRow {
  user_id: string;
  id: string;
  collection_id: string;
  name: string;
  normalized_name: string;
  area: string;
  coordinates: ItemRecord['coordinates'];
  status: ItemRecord['status'];
  recommended_by: string;
  recommended_note: string;
  manual_verdict_override: ItemRecord['manualVerdictOverride'];
  overall_verdict: ItemRecord['overallVerdict'];
  overall_score: number | null;
  attributes: Record<string, unknown>;
  tags: string[];
  is_sample: boolean;
  created_at: string;
  updated_at: string;
  deleted_at: string | null;
}

interface RemoteEntryRow {
  user_id: string;
  id: string;
  item_id: string;
  visited_at: string;
  verdict: EntryRecord['verdict'];
  reason: string;
  score: number | null;
  price_paid: EntryRecord['pricePaid'];
  who_with: string;
  notes: string;
  sub_items: EntryRecord['subItems'];
  photos: EntryRecord['photos'];
  tags: string[];
  is_sample: boolean;
  created_at: string;
  updated_at: string;
  deleted_at: string | null;
}

interface RemoteSettingsRow {
  user_id: string;
  theme: SettingsRecord['theme'];
  currency: string;
  default_area: string;
  sample_dismissed: boolean;
  updated_at: string;
}

function toTimestampMs(iso: string | null | undefined): number {
  if (!iso) return 0;
  const ms = Date.parse(iso);
  return Number.isNaN(ms) ? 0 : ms;
}

export function createSupabaseRemoteAdapter(
  client: SupabaseClient,
  userId: string,
): RemoteSyncAdapter {
  return {
    async pullAll() {
      const [colRes, itemRes, entryRes, settingsRes] = await Promise.all([
        client.from('collections').select('*').eq('user_id', userId),
        client.from('items').select('*').eq('user_id', userId),
        client.from('entries').select('*').eq('user_id', userId),
        client.from('user_settings').select('*').eq('user_id', userId).maybeSingle(),
      ]);

      if (colRes.error) throw colRes.error;
      if (itemRes.error) throw itemRes.error;
      if (entryRes.error) throw entryRes.error;
      if (settingsRes.error) throw settingsRes.error;

      const collections: CollectionRecord[] = ((colRes.data ?? []) as RemoteCollectionRow[]).map(
        (r) => ({
          id: r.id,
          slug: r.slug,
          name: r.name,
          isBuiltIn: r.is_built_in,
          labelKind: r.label_kind,
          fields: r.fields ?? [],
          createdAt: r.created_at,
          updatedAt: r.updated_at,
          deletedAt: r.deleted_at,
        }),
      );

      const items: ItemRecord[] = ((itemRes.data ?? []) as RemoteItemRow[]).map((r) => ({
        id: r.id,
        collectionId: r.collection_id,
        name: r.name,
        normalizedName: r.normalized_name,
        area: r.area,
        coordinates: r.coordinates,
        status: r.status,
        recommendedBy: r.recommended_by,
        recommendedNote: r.recommended_note,
        manualVerdictOverride: r.manual_verdict_override,
        overallVerdict: r.overall_verdict,
        overallScore: r.overall_score,
        attributes: r.attributes ?? {},
        tags: r.tags ?? [],
        isSample: r.is_sample,
        createdAt: r.created_at,
        updatedAt: r.updated_at,
        deletedAt: r.deleted_at,
      }));

      const entries: EntryRecord[] = ((entryRes.data ?? []) as RemoteEntryRow[]).map((r) => ({
        id: r.id,
        itemId: r.item_id,
        visitedAt: r.visited_at,
        verdict: r.verdict,
        reason: r.reason,
        score: r.score,
        pricePaid: r.price_paid,
        whoWith: r.who_with,
        notes: r.notes,
        subItems: r.sub_items ?? [],
        photos: r.photos ?? [],
        tags: r.tags ?? [],
        isSample: r.is_sample,
        createdAt: r.created_at,
        updatedAt: r.updated_at,
        deletedAt: r.deleted_at,
      }));

      const sr = settingsRes.data as RemoteSettingsRow | null;
      const settings: SettingsRecord | null = sr
        ? {
            id: 'app-settings',
            theme: sr.theme,
            currency: sr.currency,
            defaultArea: sr.default_area,
            sampleDismissed: sr.sample_dismissed,
            updatedAt: sr.updated_at,
          }
        : null;

      return { collections, items, entries, settings };
    },

    async upsertCollections(rows) {
      if (rows.length === 0) return;
      const payload: RemoteCollectionRow[] = rows.map((c) => ({
        user_id: userId,
        id: c.id,
        slug: c.slug,
        name: c.name,
        is_built_in: c.isBuiltIn,
        label_kind: c.labelKind,
        fields: c.fields,
        created_at: c.createdAt,
        updated_at: c.updatedAt,
        deleted_at: c.deletedAt,
      }));
      const { error } = await client
        .from('collections')
        .upsert(payload, { onConflict: 'user_id,id' });
      if (error) throw error;
    },

    async upsertItems(rows) {
      if (rows.length === 0) return;
      const payload: RemoteItemRow[] = rows.map((i) => ({
        user_id: userId,
        id: i.id,
        collection_id: i.collectionId,
        name: i.name,
        normalized_name: i.normalizedName,
        area: i.area,
        coordinates: i.coordinates,
        status: i.status,
        recommended_by: i.recommendedBy,
        recommended_note: i.recommendedNote,
        manual_verdict_override: i.manualVerdictOverride,
        overall_verdict: i.overallVerdict,
        overall_score: i.overallScore,
        attributes: i.attributes,
        tags: i.tags,
        is_sample: i.isSample,
        created_at: i.createdAt,
        updated_at: i.updatedAt,
        deleted_at: i.deletedAt,
      }));
      const { error } = await client.from('items').upsert(payload, { onConflict: 'user_id,id' });
      if (error) throw error;
    },

    async upsertEntries(rows) {
      if (rows.length === 0) return;
      const payload: RemoteEntryRow[] = rows.map((e) => ({
        user_id: userId,
        id: e.id,
        item_id: e.itemId,
        visited_at: e.visitedAt,
        verdict: e.verdict,
        reason: e.reason,
        score: e.score,
        price_paid: e.pricePaid,
        who_with: e.whoWith,
        notes: e.notes,
        sub_items: e.subItems,
        photos: e.photos,
        tags: e.tags,
        is_sample: e.isSample,
        created_at: e.createdAt,
        updated_at: e.updatedAt,
        deleted_at: e.deletedAt,
      }));
      const { error } = await client
        .from('entries')
        .upsert(payload, { onConflict: 'user_id,id' });
      if (error) throw error;
    },

    async upsertSettings(row) {
      const payload: RemoteSettingsRow = {
        user_id: userId,
        theme: row.theme,
        currency: row.currency,
        default_area: row.defaultArea,
        sample_dismissed: row.sampleDismissed,
        updated_at: row.updatedAt || new Date().toISOString(),
      };
      const { error } = await client
        .from('user_settings')
        .upsert(payload, { onConflict: 'user_id' });
      if (error) throw error;
    },
  };
}

function diffRecords<T extends { id: string; updatedAt: string }>(
  localList: T[],
  remoteList: T[],
): { toPush: T[]; toPull: T[] } {
  const localMap = new Map(localList.map((r) => [r.id, r]));
  const remoteMap = new Map(remoteList.map((r) => [r.id, r]));
  const toPush: T[] = [];
  const toPull: T[] = [];

  for (const local of localList) {
    const remote = remoteMap.get(local.id);
    if (!remote || toTimestampMs(local.updatedAt) > toTimestampMs(remote.updatedAt)) {
      toPush.push(local);
    }
  }

  for (const remote of remoteList) {
    const local = localMap.get(remote.id);
    if (!local || toTimestampMs(remote.updatedAt) > toTimestampMs(local.updatedAt)) {
      toPull.push(remote);
    }
  }

  return { toPush, toPull };
}

export async function syncWithRemoteAdapter(
  store: NotebookStore,
  adapter: RemoteSyncAdapter,
): Promise<SyncResult> {
  const [local, remote] = await Promise.all([
    store.exportSyncSnapshot(),
    adapter.pullAll(),
  ]);

  // Never sync synthetic sample items/entries across devices
  const localItems = local.items.filter((i) => !i.isSample);
  const remoteItems = remote.items.filter((i) => !i.isSample);
  const localEntries = local.entries.filter((e) => !e.isSample);
  const remoteEntries = remote.entries.filter((e) => !e.isSample);

  const cols = diffRecords(local.collections, remote.collections);
  const items = diffRecords(localItems, remoteItems);
  const entries = diffRecords(localEntries, remoteEntries);

  let pulledSettings: SettingsRecord | null = null;
  let pushSettings: SettingsRecord | null = null;
  if (local.settings && remote.settings) {
    if (toTimestampMs(remote.settings.updatedAt) > toTimestampMs(local.settings.updatedAt)) {
      pulledSettings = remote.settings;
    } else if (toTimestampMs(local.settings.updatedAt) > toTimestampMs(remote.settings.updatedAt)) {
      pushSettings = local.settings;
    }
  } else if (remote.settings && !local.settings) {
    pulledSettings = remote.settings;
  } else if (local.settings && !remote.settings) {
    pushSettings = local.settings;
  }

  if (
    cols.toPull.length > 0 ||
    items.toPull.length > 0 ||
    entries.toPull.length > 0 ||
    pulledSettings !== null
  ) {
    await store.applyRemoteSyncSnapshot({
      collections: cols.toPull,
      items: items.toPull,
      entries: entries.toPull,
      settings: pulledSettings,
    });
  }

  // Push in foreign-key order: collections -> items -> entries -> settings
  await adapter.upsertCollections(cols.toPush);
  await adapter.upsertItems(items.toPush);
  await adapter.upsertEntries(entries.toPush);
  if (pushSettings) {
    await adapter.upsertSettings(pushSettings);
  }

  return {
    pushedCollections: cols.toPush.length,
    pushedItems: items.toPush.length,
    pushedEntries: entries.toPush.length,
    pulledCollections: cols.toPull.length,
    pulledItems: items.toPull.length,
    pulledEntries: entries.toPull.length,
  };
}
