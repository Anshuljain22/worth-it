# Worth It (Verdict)

A local-first pocket ledger for things you try — restaurants and dishes, perfumes, places, drinks, things you own, and custom collections — built for ten-second recommendations.

## Stack

- **App:** Next.js (App Router, TypeScript, Tailwind CSS) — static-first pages with one serverless parser route in Phase 4
- **Storage:** Browser IndexedDB (no user accounts or server database in v1)
- **Self-hosted fonts:** Courier Prime, Newsreader, IBM Plex Sans (`@fontsource`, `SIL OFL 1.1` — see `docs/licenses/`)
- **Hosting & Phase 4 Free Stack:** Vercel Hobby + Upstash Redis Free + Cloudflare Turnstile Free + Google Gemini API free tier

## Commands

```bash
npm run dev        # Start local dev server
npm run lint       # Run ESLint
npm run typecheck  # Run TypeScript check
npm test           # Run unit tests (Vitest)
npm run build      # Production Next.js build
```

## Documentation

- Project plan: [docs/PLAN.md](docs/PLAN.md)
- Frontend design plan: [docs/FRONTEND-DESIGN-PLAN.md](docs/FRONTEND-DESIGN-PLAN.md)
- Decision notes: [docs/decisions/](docs/decisions/)
- Design screenshots: [docs/design-log/](docs/design-log/)
- Agent instructions: [AGENTS.md](AGENTS.md)
