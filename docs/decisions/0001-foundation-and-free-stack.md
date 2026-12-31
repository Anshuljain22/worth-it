# 0001: Foundation, design tokens, and $0 stack

- **Date:** 2026-12-31
- **Status:** Accepted
- **Phase:** 0 (Setup)

## Context

`Worth It` (working name `Verdict`) is a local-first personal notebook for things a person tries, designed around rapid capture and 10-second recommendations. Version 1 has no user accounts, no server database, and a strict `$0` operational budget.

## Decisions

1. **Framework & Build Mode:** Next.js App Router (TypeScript) configured static-first without `output: 'export'`, so pages pre-render while keeping `/api/parse-note` available as a single serverless Route Handler in Phase 4.
2. **CSP & Bot Protection:** Security headers (including `Content-Security-Policy`) are delivered via `next.config.ts` `headers()` rather than per-request nonces so pages remain static-cacheable. Cloudflare Turnstile (`challenges.cloudflare.com`) is the sole external script allowed in CSP.
3. **Self-Hosted Typography:** Three open-licensed (`SIL OFL 1.1`) font families bundled locally via `@fontsource` (`Courier Prime` for labels/prices, `Newsreader` for warm readable notes, and `IBM Plex Sans` for UI/tabular numbers) so runtime emits zero third-party font requests and builds are reproducible offline.
4. **Light & Dark Pocket-Ledger Tokens:** Exact light palette from Section 5 paired with `Pocket Ledger Night` (`#191714` paper, `#221F1B` card, `#EFE7D6` ink, and WCAG AA contrast-verified stamps across all five label surfaces).
5. **$0 Hosting & Abuse Stack:** Vercel Hobby (non-commercial personal app) + Upstash Redis Free (atomic rate-limit and budget-breaker counters) + Cloudflare Turnstile Free + Google Gemini API free tier.
6. **Testing:** Vitest for fast unit/logic tests starting in Phase 0, expanding to component and Playwright E2E/screenshot checks in Phase 2+.

## Consequences

- Phase 0 delivers an empty deployable shell with verified CI, typecheck, lint, unit tests, dependency audit, and secret scanning.
- No secrets or personal data are stored in the repository; Phase 4 secrets live exclusively in `.env.local` (ignored) and Vercel environment settings.
