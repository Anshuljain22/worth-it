# 0003: Search, Answer Mode ranking, and Note Parser guardrails

- **Date:** 2026-12-31
- **Status:** Accepted
- **Phases:** 2–6

## Context

Phases 2–6 introduce the full pocket-ledger UI, in-browser full-text & dish search, deterministic Answer Mode recommendations, and the serverless Gemini note parser.

## Decisions

1. **Client Search & Dish Index (`src/lib/search/index.ts`):** Pure filtering/sorting functions scan local IndexedDB records in memory with URL query-parameter sync on `/c/[slug]`. `searchDishes` checks each restaurant's latest non-deleted verdict per normalized dish name so updated opinions replace stale dish verdicts.
2. **Deterministic Answer Mode (`src/lib/answer/ranker.ts`):** Excludes `want_to_try` and `skip` items, prefers `go` items (falling back to `maybe` only if fewer than 3 `go` matches exist), applies tag/vibe/budget/area filters, adds a gentle boost for places not visited recently, and records human-readable `reasons` per pick.
3. **Note Parser Isolation & Abuse Controls (`src/lib/parser/` & `/api/parse-note`):**
   - Uses `@google/genai` (`gemini-2.5-flash`) with `responseMimeType: 'application/json'` and `responseSchema`, isolating user notes inside `<untrusted_note>` tags with zero model tools.
   - Enforces origin checks, 2,000-character note limits, Cloudflare Turnstile verification (when `TURNSTILE_SECRET_KEY` is set), and Upstash Redis REST pipeline rate-limiting + daily/monthly budget breakers (when configured), falling back to `/add?prefillNotes=...` whenever offline, rate-limited, or unconfigured.
4. **Client Photo Compression (`src/lib/media/photos.ts`):** Re-encodes uploaded images through an offscreen `<canvas>` clamped to `1200px` max edge and capped at 4 photos per entry, stripping EXIF/GPS metadata.
