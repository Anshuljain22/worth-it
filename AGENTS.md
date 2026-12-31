<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->

<!-- BEGIN:nextjs-agent-upgrade -->

## Next.js upgrade reminders

Upgrade reminders emitted by this project's installed Next.js CLI during `next dev` or `next build` are part of the `experimental.agentUpgrade` workflow. Follow these reminders' instructions while respecting user instructions declining upgrades.

<!-- END:nextjs-agent-upgrade -->

## Worth It (Verdict) Project Rules

Read [docs/PLAN.md](docs/PLAN.md) before making architectural or UI changes.

### Commands

- `npm run dev` — start Next.js development server
- `npm run lint` — run ESLint
- `npm run typecheck` — run `tsc --noEmit`
- `npm test` — run Vitest unit tests
- `npm run build` — build production bundle

### Folder Map

- `src/app/` — Next.js App Router pages (`/`, `/c/[slug]`, `/item/[id]`, `/add`, `/parse`, `/answer`, `/settings`) and `/api/parse-note`
- `src/components/` — Pocket Ledger shell, IndexedDB provider, `CategoryLabel`, `VerdictStamp`, and `DishVerdictRow`
- `src/design/` — light/dark pocket-ledger tokens and unit tests
- `src/lib/schemas/` — Zod schemas, record types, and name/slug normalization
- `src/lib/collections/` — built-in templates and custom collection field definitions
- `src/lib/db/` — IndexedDB wrapper, migrations, repositories, undo, and sample seeder
- `src/lib/search/` — in-browser filtering, sorting, and dish search index
- `src/lib/answer/` — deterministic Answer Mode ranker and Pick for us
- `src/lib/parser/` — Gemini structured output parser, Upstash Redis guardrails, and 60-note eval set
- `src/lib/media/` — canvas EXIF-stripping photo compression
- `src/lib/sync/` — Supabase auth client and bidirectional LWW cross-device sync
- `supabase/migrations/` — Postgres schema and per-user RLS policies
- `docs/PLAN.md` — master v1 project plan
- `docs/FRONTEND-DESIGN-PLAN.md` — standalone UI/UX specification for frontend design work
- `docs/decisions/` — short ADR decision notes for major implementation choices
- `docs/design-log/` — phone/tablet/desktop screenshots per UI change
- `docs/licenses/` — open-source font licenses

### Guardrails

- **Branches & PRs:** Work locally on `main` (or local feature branches) and do not push to `origin` until the human confirms they are satisfied with the local outcome.
- **No secrets or personal data:** Never commit `.env*`, API keys, or real personal data. Test data is synthetic.
- **Anti-template rules:** No dark glass, gradient hero sections, star ratings, AI sparkle icons, or emoji/stock icons as illustrations.
- **CSP:** Strict CSP via `next.config.ts`; zero third-party scripts are permitted in v1.
- **Decision notes:** Record major implementation choices in `docs/decisions/`.
