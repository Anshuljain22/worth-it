-- Initial Worth It (Verdict) cross-device sync schema with strict per-user RLS

create table if not exists public.collections (
  user_id uuid not null default auth.uid(),
  id text not null,
  slug text not null,
  name text not null,
  is_built_in boolean not null default false,
  label_kind text not null check (label_kind in ('receipt', 'bottle', 'ticket', 'coaster', 'plain')),
  fields jsonb not null default '[]'::jsonb,
  created_at timestamptz not null,
  updated_at timestamptz not null,
  deleted_at timestamptz,
  primary key (user_id, id)
);

create table if not exists public.items (
  user_id uuid not null default auth.uid(),
  id text not null,
  collection_id text not null,
  name text not null,
  normalized_name text not null,
  area text not null default '',
  coordinates jsonb,
  status text not null check (status in ('tried', 'want_to_try')),
  recommended_by text not null default '',
  recommended_note text not null default '',
  manual_verdict_override text check (manual_verdict_override in ('go', 'maybe', 'skip')),
  overall_verdict text check (overall_verdict in ('go', 'maybe', 'skip')),
  overall_score integer check (overall_score between 1 and 10),
  attributes jsonb not null default '{}'::jsonb,
  tags jsonb not null default '[]'::jsonb,
  is_sample boolean not null default false,
  created_at timestamptz not null,
  updated_at timestamptz not null,
  deleted_at timestamptz,
  primary key (user_id, id),
  foreign key (user_id, collection_id) references public.collections(user_id, id) on delete cascade
);

create table if not exists public.entries (
  user_id uuid not null default auth.uid(),
  id text not null,
  item_id text not null,
  visited_at timestamptz not null,
  verdict text not null check (verdict in ('go', 'maybe', 'skip')),
  reason text not null default '',
  score integer check (score between 1 and 10),
  price_paid jsonb,
  who_with text not null default '',
  notes text not null default '',
  sub_items jsonb not null default '[]'::jsonb,
  photos jsonb not null default '[]'::jsonb,
  tags jsonb not null default '[]'::jsonb,
  is_sample boolean not null default false,
  created_at timestamptz not null,
  updated_at timestamptz not null,
  deleted_at timestamptz,
  primary key (user_id, id),
  foreign key (user_id, item_id) references public.items(user_id, id) on delete cascade
);

create table if not exists public.user_settings (
  user_id uuid primary key default auth.uid(),
  theme text not null default 'system' check (theme in ('system', 'light', 'dark')),
  currency text not null default 'INR',
  default_area text not null default '',
  sample_dismissed boolean not null default false,
  updated_at timestamptz not null
);

create index if not exists idx_collections_user_updated on public.collections (user_id, updated_at);
create index if not exists idx_items_user_collection on public.items (user_id, collection_id);
create index if not exists idx_items_user_updated on public.items (user_id, updated_at);
create index if not exists idx_entries_user_item on public.entries (user_id, item_id);
create index if not exists idx_entries_user_updated on public.entries (user_id, updated_at);

alter table public.collections enable row level security;
alter table public.items enable row level security;
alter table public.entries enable row level security;
alter table public.user_settings enable row level security;

revoke all on public.collections, public.items, public.entries, public.user_settings from anon;
grant select, insert, update, delete on public.collections, public.items, public.entries, public.user_settings to authenticated;

-- Collections policies
create policy "collections_select_own" on public.collections
  for select to authenticated using ((select auth.uid()) = user_id);
create policy "collections_insert_own" on public.collections
  for insert to authenticated with check ((select auth.uid()) = user_id);
create policy "collections_update_own" on public.collections
  for update to authenticated using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);
create policy "collections_delete_own" on public.collections
  for delete to authenticated using ((select auth.uid()) = user_id);

-- Items policies
create policy "items_select_own" on public.items
  for select to authenticated using ((select auth.uid()) = user_id);
create policy "items_insert_own" on public.items
  for insert to authenticated with check ((select auth.uid()) = user_id);
create policy "items_update_own" on public.items
  for update to authenticated using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);
create policy "items_delete_own" on public.items
  for delete to authenticated using ((select auth.uid()) = user_id);

-- Entries policies
create policy "entries_select_own" on public.entries
  for select to authenticated using ((select auth.uid()) = user_id);
create policy "entries_insert_own" on public.entries
  for insert to authenticated with check ((select auth.uid()) = user_id);
create policy "entries_update_own" on public.entries
  for update to authenticated using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);
create policy "entries_delete_own" on public.entries
  for delete to authenticated using ((select auth.uid()) = user_id);

-- User settings policies
create policy "user_settings_select_own" on public.user_settings
  for select to authenticated using ((select auth.uid()) = user_id);
create policy "user_settings_insert_own" on public.user_settings
  for insert to authenticated with check ((select auth.uid()) = user_id);
create policy "user_settings_update_own" on public.user_settings
  for update to authenticated using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);
create policy "user_settings_delete_own" on public.user_settings
  for delete to authenticated using ((select auth.uid()) = user_id);
