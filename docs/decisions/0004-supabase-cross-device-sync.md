# 0004: Supabase cross-device sync with per-user RLS

- **Date:** 2026-12-31
- **Status:** Accepted
- **Scope:** Cross-device sync requested by user

## Context

In device-only IndexedDB mode, entries saved on a laptop were unavailable on a phone. The user opted for automatic cross-device sync via Supabase Free tier.

## Decisions

1. **Supabase Project & Schema (`supabase/migrations/20261231_init_worth_it_sync.sql`):** Created free project `worth-it` (`ap-south-1`, `ukuoecmqedpxdeiouwiq`) with `collections`, `items`, `entries`, and `user_settings` tables using composite `(user_id, id)` primary keys so built-in collection IDs (`builtin-restaurants`, etc.) stay isolated per user.
2. **Strict Per-User RLS:** Revoked `anon` privileges, granted access to `authenticated` only, and enforced `(select auth.uid()) = user_id` on `SELECT`, `INSERT`, `UPDATE` (`USING` + `WITH CHECK`), and `DELETE`. Verified zero security lints via Supabase `get_advisors`.
3. **Local-First Bidirectional LWW Sync (`src/lib/sync/supabaseSync.ts`):** IndexedDB remains the primary fast store; when signed in, records merge using `updatedAt` timestamps (propagating `deletedAt` soft-delete tombstones) while excluding `isSample: true` items so sample notebooks never duplicate across devices.
4. **CSP:** Updated `next.config.ts` `connect-src` to allow `https://*.supabase.co` and `wss://*.supabase.co`.
