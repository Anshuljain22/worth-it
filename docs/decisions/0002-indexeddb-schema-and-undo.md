# 0002: IndexedDB schema, migrations, and soft-delete undo

- **Date:** 2026-12-31
- **Status:** Accepted
- **Phase:** 1 (Data layer and collections)

## Context

Phase 1 requires local-first storage in IndexedDB with schema migrations, five built-in templates, user-defined custom collections, `want_to_try` item promotion, `isSample` synthetic seeding/clearing, and undo for destructive actions.

## Decisions

1. **Custom Typed Wrapper (`src/lib/db/notebookDb.ts`):** Uses native IndexedDB directly with injectable `IDBFactory` and `dbName` options instead of a third-party ORM, keeping bundle size minimal and enabling isolated `fake-indexeddb` unit tests.
2. **Schema Versioning (`DB_VERSION = 2`):** `onupgradeneeded` handles fresh store/index creation and `v1 -> v2` cursor migrations that backfill `status`, `normalizedName`, `deletedAt`, nullable `coordinates`, and `isSample` flags on legacy records.
3. **Soft Deletes & Cascade Undo:** Deleting a custom collection, item, or entry stamps a shared `deletedAt` UTC timestamp across the target and its children and returns an `UndoToken`. Calling `undo(token)` restores matching records and recalculates affected items' `overallVerdict`.
4. **`want_to_try` Lifecycle:** Items store `status: 'tried' | 'want_to_try'` plus `recommendedBy` and `recommendedNote`. Logging the first entry via `promoteWantToTryItem` transitions `status` to `'tried'` while preserving recommendation provenance.
5. **Sample Isolation:** Synthetic sample records are marked `isSample: true` so `clearSampleData()` removes only sample data without touching user-created items or entries.
