# Verdict: project plan for coding agents

*Version 1, 31 December 2026. Written to be handed to any coding agent. This is a new project with no existing code. Working name: Verdict.*

## 0. Read this first (instructions to the agent)

- Product: a personal notebook for things a person tries (restaurants and their dishes, perfumes, places, drinks, things they own, and anything else), so that when a friend asks where to go or what to buy, the answer takes ten seconds.
- Scope was set by the human. Read section 2 before anything else. Several ideas were deliberately left out of version 1 and are listed in section 15. Do not build them now, but do not design anything that blocks them.
- This is a new project. Phase 0 creates the repo. ASK the human for the repo name, the hosting account, and the AI provider.
- Work in small pull requests, one per task. Meet each phase’s acceptance criteria before starting the next.
- Items marked ASK need a human decision. Stop and ask rather than guessing.
- Never commit secrets or real personal data. Test data is synthetic.
- This document contains no code on purpose. Record each major implementation choice as a short decision note in docs/decisions.

## 1. Product summary

Verdict replaces the notes app. A person records what they tried, what exactly was good or bad (which dish to order again, which to skip), and gives a clear verdict. Later, a friend asks a question, and the answer mode turns filters like occasion, budget, and area into three confident picks.

What already exists, so the gaps are clear: Beli covers restaurants only; Rate Anything and RateBud rate any category but are iPhone apps; Memolli covers food and drinks; Taste Log is an iPhone diary. One Beli user complained that it ranks very different restaurants against each other, so Verdict ranks only within a list. The gaps Verdict fills: it works in any browser (Android, iPhone, laptop), it records the dish-level verdict, it has per-category details (such as perfume notes), and it is built around answering a friend quickly.

## 2. Scope

In version 1:

- Collections with templates: Restaurants, Perfumes, Places, Drinks, Things I Own, plus custom collections.
- Items and visits: an item is a place or product; each visit or use is an entry, so opinions can change over time.
- Want to try list: save unvisited recommendations with who recommended it and why, and promote them to a tried entry once visited.
- A verdict system: Go, Maybe, or Skip, with a one-line reason and an optional score.
- Sub-items: for example dishes marked order again or skip.
- Per-category details (section 3).
- The one smart feature: turn a messy note into a structured entry (section 7).
- Answer mode: pick an occasion, budget, and vibe and get three picks; a pick for us button; search by dish across all restaurants (section 8).
- The look: a physical label per category under one consistent system, with verdict stamps instead of stars (section 5), in both light and dark themes.

Not in version 1 (see section 15 for how to keep the door open):

- Sharing: the public hometown guide page, QR code and link, and verdict cards as images.
- Map view: interactive map, pin placement, area geocoding, and map tile providers.
- Fast capture extras: adding a place by sharing a Google Maps link, voice notes, offline mode, import from notes or CSV or Maps lists, export, and the extra big-button one-handed layout work.
- The other smart extras: plain-language search, the taste profile, and the year in tastes recap.

## 3. Concepts and data (in plain language)

- Collection: a named group with a template of fields. Built-in templates below. Custom collections let the person choose their own fields from a short menu (text, number, price, choice with an editable list of options, tags, date, yes or no), default to the plain tag label (or let the person pick from the five label styles), and preserve stored values on existing items if fields are edited later.
- Item: one thing in a collection (a restaurant, a perfume, a cafe), with a status (`tried` or `want_to_try`). Unvisited `want_to_try` items store `recommendedBy` and `recommendedNote`, and convert to `tried` in one tap when logging the first visit.
- Entry (visit or use): a dated record under an item, with its own verdict, notes, price paid, who it was with, and photos if added.
- Sub-item: a thing inside an entry, such as a dish, with its own verdict (order again, fine, skip) and note.
- Verdict: Go, Maybe, or Skip, plus a one-line reason and an optional 1–10 numeric score (rendered as a plain badge, never as stars). An item’s overall verdict follows the latest entry unless the person overrides it; a manual override stays active until the person clears it. The history of verdicts is kept.
- Tags and occasions: date night, family, quick bite, work lunch, gift, and more, editable.
- Lists: ranking happens only inside one collection or tag list (via Answer mode), never across unlike things.

Templates:

- Restaurants: area, cuisine, price for two, wait time, noise level, parking, veg-friendly, best occasion, who with, dishes (order again, fine, or skip).
- Perfumes: brand, top, heart, and base notes, longevity, projection, best season, best occasion, bottle size, price, where bought, and a running low flag.
- Places: area, vibe, best time to go, crowd, hidden-gem flag, entry cost.
- Drinks: type, brand, pairing, price, where bought, serving style.
- Things I Own: purchase date, price, where bought, warranty end date, and a still happy with it? check one month and one year after buying (surfaced as an in-app prompt banner on Home and the item page when opened past the milestone; no background jobs).

Storage notes: price stored with currency (INR `₹` by default), location stored as area text in version 1 (with optional coordinates kept nullable in the schema for version 2 Map view), dates in UTC with the device time zone. Default home area is configured by the person in Settings (no personal location hardcoded in the repository).

## 4. Screens and flows

### 4.1 Home

The collections as a shelf of labels, a quick add button, and the most recent entries. No empty dashboards: a first-time person sees sample data they can delete.

### 4.2 Collection view

A list of items as label cards (a receipt, a bottle tag, a ticket stub, a coaster, a plain tag), filtered and sorted by verdict (plus a Want to try filter), recency, price, and tags. Want to try cards include a one-tap "Tried it" action to log the first entry.

### 4.3 Item page

The label at the top, the verdict stamp, a timeline of entries, a dishes or notes section (order again and skip lists up front, since that is what people ask about, with fine items and full notes in the visit timeline), details, and photos.

### 4.4 Add or edit an entry

A fast form with smart defaults: today’s date, the last used collection, recent tags, and the last area. Required fields are only the item name and the verdict. Everything else is optional. If the typed item name matches an existing item in the same collection, suggest adding a visit to it instead of creating a duplicate. Undo on every destructive action.

### 4.5 Messy note to structured entry (the AI feature)

A large text box accepts a note typed or pasted as written (for example: Zaika butter chicken great naan meh 600 for two, go with family). The app shows a review screen with the extracted fields highlighted beside the original note. The person edits and saves. Details are in section 7.

### 4.6 Answer mode

Described in section 8.

### 4.7 Settings

Theme, currency, default area, clear data, and a plain statement of what is stored where.

## 5. Design direction

Concept: a pocket ledger of verdicts. Everything has a physical label, and the verdict arrives as an ink stamp.

- Labels: a receipt for restaurants, a bottle tag for perfumes, a ticket stub for places, a coaster for drinks, a plain tag for things owned. One consistent system of layout, spacing, and typography underneath.
- Verdict stamps replace stars. Go is a check in a circle, Maybe is a tilde in a diamond, Skip is a cross in a square. Words and shapes carry the meaning, color supports it. The stamp lands with a short thud animation when the verdict is saved (reduced motion gets a plain appearance).
- Palette (light): Paper #F5EFE2, Ink #1B1A17, Go green #2F7D4F, Maybe amber #D89B2B, Skip red #B5382E, with label accents: receipt cream #EDE3CC, bottle rose #D9A5A0, ticket blue #3A5A8C, coaster kraft #B58B5A.
- Palette (dark — Pocket Ledger Night): Paper #191714, Elevated Card #221F1B, Hairline / Perforation #36312A, Ink #EFE7D6, Muted Ink #A89F8D, Go green #58B87E, Maybe amber #E6B045, Skip red #EC756A, with dark label surfaces and accents: receipt #28241D / #CBBFA4, bottle #2E2222 / #CFA09B, ticket #1C2533 / #7A9DCF, coaster #2B2219 / #C49B68, plain tag #24221E / #A89F8D. Flat tactile surfaces only; no dark-glass blur or glow.
- Type, three families at most, self-hosted: a condensed typewriter-style face for labels and prices, a warm readable text face for notes, and a tabular-figure face for numbers.
- Texture: paper grain, perforated edges, slight stamp misregistration. Used on labels and stamps only, never on every container.
- Layout: mobile first, large touch targets, one clear primary action per screen, no sidebar of identical icons.

Anti-template rules (the agent must follow):

- Banned: dark glass dashboards, gradient hero sections, grids of identical rounded cards, emoji or stock icons as illustrations, star ratings, AI sparkle icons, hover-lift on everything, the default Tailwind look.
- Required: the palette and type above, the stamp as the signature moment, real data in every view, plain specific copy for empty and error states, and a screenshot test: would this be recognizable as Verdict with the logo covered?

Quality floor (not a feature list): semantic HTML, visible keyboard focus, readable contrast, text that scales, and verdicts never conveyed by color alone. The deferred capture extras in section 15 are separate.

## 6. Frontend architecture

- Next.js (App Router) with TypeScript, built static-first (pages pre-rendered by default, without `output: 'export'` so the serverless route handler runs in the same project), and Tailwind configured from the design tokens in section 5. ASK if the human prefers a different framework. A framework is chosen mainly because it hosts the one serverless function (section 10) in the same project.
- Local-first data layer: IndexedDB through a small typed wrapper, repositories per feature, transactions, schema versions with migrations that run on the device, and an in-memory index for fast search and filters.
- Validation of every form and every AI response with a schema library.
- Strict Content-Security Policy delivered via HTTP response headers (`next.config` or host config).
- State: a small store for the current filters and selection. The URL carries the collection, filters, and item so views can be bookmarked.
- Search: a lightweight in-browser full-text index over item names, dishes, notes, and tags.
- Animation: one library, used only for the stamp and screen transitions.
- Testing: unit tests for filters, ranking, price parsing, and data migrations; component tests; end-to-end tests for add entry, verdict history, the note parser flow with a mocked AI, and answer mode; screenshot checks at phone, tablet, and desktop widths; automated accessibility checks.
- Performance budgets: fast first load on a mid-range phone and instant filtering with a few thousand entries.
- Structure by feature (collections, items, entries, parser, answer mode, settings), with shared label and stamp components and pure logic modules that have tests.

## 7. The note parser (the only AI feature in version 1)

Goal: turn a messy note into a structured entry the person confirms.

- Input: the note text, the current date, the person’s default area and currency, and the list of existing collection names.
- Output, validated against a strict schema: a guessed collection, item name, area, visit date (default today; understands words like yesterday and last Friday), price and what it covers (for example, for two), the overall verdict suggestion with the reason, dishes or sub-items each with a verdict, tags and occasions, and leftover text kept as notes.
- Rules: never invent a fact. A field not stated in the note stays empty. Show the original note beside the result. Handle mixed English and Hindi written in English letters, slang, and shorthand like 1.2k. Map words like meh to Maybe or Skip as a suggestion, never silently. Accept multiple items in one note by proposing separate entries.
- Matching: compare the extracted item name using normalized case-insensitive matching within the guessed collection (showing area to disambiguate). If it matches an existing item, propose adding a visit to it instead of creating a duplicate, and let the person choose.
- Review screen: highlighted fields, a confidence cue on uncertain ones, edit-in-place, and save. If the parser fails or is offline, open the manual form with the raw note pre-filled in the notes field.
- Untrusted input: the note is untrusted text. Keep instructions and note text strictly separate, give the model no tools, accept only the structured output, and send no identifiers or location beyond what the note itself says.
- Evaluation: build a test set of about 60 messy notes (English and Hindi in English letters) with the expected structure, measure per-field accuracy, and rerun it whenever the prompt or model changes.
- Provider: ASK the human. A free-tier model is fine to start. Free-tier limits are applied per project, differ by model, and can change without notice, so check the real limits in the provider’s console, add caching, backoff on rate-limit errors, and the manual form as a graceful fallback. As far as I know, content sent through a free tier may be used by the provider to improve its products. Verify the current terms and say plainly in the privacy notice what is sent.

## 8. Answer mode (no AI)

- Inputs: collection, occasion or tags, budget range, area, and vibe words (from tags). All optional. Budget range compares stored numeric prices directly within the selected collection (e.g., `price for two` on Restaurants) so units stay consistent.
- Selection: keep `tried` items whose latest verdict is Go (Maybe if nothing else fits; exclude `want_to_try` items from default picks), then rank deterministically by how well tags and vibe words match, price fit, how long since the last visit (a gentle boost to places not visited recently), and the strength of the reason (scored from having a non-empty reason, number of `order again` dishes, and optional 1–10 score if set).
- Output: three picks, each with the reason in the person’s own words and the best dishes to order (the order again list), plus a Pick for us button that chooses randomly among the top three matches under the active filters.
- Dish search: type a dish and see every restaurant where its latest dish verdict is `order again`, with visit dates and prices (and full dish history on the item page).
- Explainability: every pick says why it matched, so the person can trust it and correct their data.

## 9. Data and storage

- Local-first: IndexedDB in the browser. No accounts and no server database in version 1. The app asks the browser for persistent storage.
- Backup: a person’s whole notebook lives on one device, and a cleared browser or lost phone loses it. Export and backup downloads are deferred to version 2 by human decision; rely on `navigator.storage.persist()` and a clear notice in Settings.
- Multi-device sync is not in version 1. Store UUIDs, UTC `createdAt`/`updatedAt` timestamps, and soft deletes (`deletedAt`) on records so both undo and future sync work cleanly.
- Photos (optional on entries): re-encoded and compressed in the browser via HTML `<canvas>` (which strips EXIF/GPS metadata) before saving, capped at 4 photos per entry and 1200px longest edge.
- Sample data: a seeder populates a small synthetic notebook tagged with `isSample: true` on first open and in tests, so users can remove sample data cleanly without wiping real entries.
- Erase all data on this device is one tap in Settings.

## 10. Backend: one serverless function

The only server code is a small function that keeps the AI key secret and calls the model.

- Endpoint: parse a note.
- No login means abuse protection is required: validate input and size-limit it, rate limit per IP and per anonymous device token (treating the device token only as a collision/loop helper, since clients can clear it), restrict allowed origins, require **Cloudflare Turnstile** (`challenges.cloudflare.com`, the sole third-party script permitted in the CSP), keep a global daily and monthly request/estimated-token budget breaker that switches the feature off at the limit, and keep a kill switch.
- Rate-limit store ($0 stack): pair **Upstash Redis (free tier)** for atomic counters (`INCR`/`EXPIRE`) backing both per-IP limits and the global budget breaker, since serverless functions share no memory and Workers KV's free tier caps writes at 1,000/day and 1 write/sec per key. Expose a lightweight status flag on a health endpoint (without personal data) so an uptime monitor can alert when the breaker trips.
- Do not store note text. Log only counts and error codes.
- Server-side AI key only: no bring-your-own-key option in Settings, since the app is exclusively for personal use.
- Return only validated structured output.

## 11. Security and privacy

- No accounts means no password storage and no access-control bugs. The notebook never leaves the device except the text of a note sent to the parser.
- A person’s restaurants, perfumes, and drinks show their habits and places, so treat it as personal data. Say plainly what is stored where in a short privacy notice.
- The main threat is cross-site scripting, because the data lives in the browser: a strict content-security policy allowing no third-party scripts other than Cloudflare Turnstile (`challenges.cloudflare.com`), escaped output everywhere, no raw HTML rendering, pinned dependencies, dependency audit and Dependabot.
- Disclose Cloudflare Turnstile in the privacy notice (and note that Map tiles/geocoding are deferred to version 2).
- Secrets only in the host’s environment settings. Secret scanning in CI. Two-factor authentication on the GitHub, hosting, and AI provider accounts.
- The parser function: the abuse protections in section 10, no stored content, and logs without personal content.
- Photos have location metadata removed.

## 12. Git and versioning

- main stays deployable. One short-lived branch per task and a pull request for each, even when working alone (Phase 0 establishes the initial `main` commit, CI workflow, and minimal app shell before PR checks and preview deploys gate all subsequent PRs; solo repo branch protection should not require a second-person approval).
- Every pull request runs lint, type check, unit tests, build, end-to-end smoke tests, a dependency audit, and a secret scan, with a preview deploy.
- Conventional commit messages. Tags: v0.1 foundation, v0.2 data layer and collections, v0.3 entries and item pages, v0.4 search and filters, v0.5 note parser, v0.6 answer mode, v1.0 launch. Keep a changelog.
- Commit decision notes, the sample data script, the label and stamp design assets with their licenses, and design-log screenshots with a line on what was tried and rejected.
- Never commit .env files or personal data. Keep AGENTS.md current with run commands, the folder map, and these rules.

## 13. Free hosting plan ($0 stack)

- App and parser function: **Vercel Hobby** (free, personal/non-commercial use, no overage billing; runs Next.js App Router natively with generous CPU and function duration limits). *Commercial-friendly alternative if ever needed:* Cloudflare Workers Free + Workers Rate Limiting binding + Upstash Redis Free (keeping the parser endpoint ultra-lean to stay under Workers' 10 ms CPU cap).
- Rate-limit and budget-breaker store: **Upstash Redis Free** (500,000 commands/month, no credit card required).
- Bot protection: **Cloudflare Turnstile Free** (unlimited challenge volume).
- No database, file storage, or scheduled jobs are needed for user notebooks, because data stays on the device.
- AI: a free-tier model with the protections in section 10.
- Monitoring: a free uptime check hitting the parser health/status endpoint and the host’s dashboard, with an alert when the AI budget breaker trips.

## 14. Roadmap with acceptance criteria

### Phase 0: setup

Create the repo, README, AGENTS.md, CI, secret scanning, preview deploys, light/dark design tokens, and the minimal app shell. Acceptance: an empty app deploys from main and CI is green.

### Phase 1: data layer and collections

IndexedDB layer with migrations, built-in templates, custom collections, `want_to_try` item support and promotion to `tried`, the `isSample` synthetic notebook seeder, and unit tests. Acceptance: collections and items (including Want to try items) can be created, edited, and deleted with undo, sample data can be cleared cleanly, and a migration test passes.

### Phase 2: entries, item pages, and verdicts (look-dev phase)

The label components, the stamp and its animation (light and dark modes), the item page, the fast entry form (including one-tap "Tried it" promotion from Want to try), and verdict history. Acceptance: the human approves the look and feel before any other screen is built, and adding an entry takes under ten seconds.

### Phase 3: search and filters

In-browser full-text search, filters, sorting, and dish search. Acceptance: instant results with a few thousand entries.

### Phase 4: the note parser

The serverless function with abuse protection (Turnstile + Upstash Redis rate limiting + budget breaker), the schema, the review screen, the duplicate-matching proposal, the manual fallback, and the evaluation set. Acceptance: the evaluation reports per-field accuracy, injection tests with hostile note text pass, abuse tests (flooding, oversized input, wrong origin, missing/invalid Turnstile token) are rejected, the budget breaker switches it off at the limit, and a simulated rate-limit error falls back to the manual form.

### Phase 5: answer mode

The ranking logic, the three picks with reasons, the Pick for us button, and explainability. Acceptance: scripted scenarios give the expected picks and the reasons are accurate.

### Phase 6: polish and launch readiness

Quality floor checks, reduced motion, performance tuning, copy pass, empty and error states, the privacy notice, a final security review (content-security policy, dependency audit, secrets scan), and tag v1.0. Acceptance: automated accessibility checks pass, budgets are met, the anti-template review passes, and the human signs off.

## 15. Deferred ideas (not in version 1)

The design must not block these.

- Map view: interactive map, pin placement, area geocoding, and map tiles (keep optional coordinates nullable in the version 1 schema).
- Sharing: a public hometown guide page, a QR code and link, and verdict cards as images, with the person choosing exactly what is public. This needs a way to publish a read-only snapshot (a static page generated from chosen items is the simplest free option) and care about what becomes public.
- Capture extras: adding a place by sharing a Google Maps link into the installed app, voice notes, offline use as an installable app, import from notes, CSV, or saved Maps lists, export, and a more thorough one-handed layout.
- Other smart extras: plain-language search, a taste profile, and the year in tastes recap.
- Sync across devices.

## 16. Definition of done (every task)

- Meets the task’s acceptance criteria and does not break existing features.
- Types, lint, tests, and build pass.
- Screenshots at phone, tablet, and desktop widths are saved to docs/design-log.
- No new secrets, no real personal data, no new third-party script (only Cloudflare Turnstile is permitted in version 1).
- The anti-template check and the quality floor check are done on every changed screen.
- Decision note written for any significant choice.

## 17. Risks

- Data loss, because everything lives on one device. Mitigation: persistent storage (`navigator.storage.persist()`) and a clear notice in Settings (backup export is deferred to v2 by human decision).
- AI mistakes in the parser. Mitigation: nothing is invented, the review screen is mandatory, and the evaluation set.
- AI endpoint abuse or quota exhaustion. Mitigation: the protections in section 10 (Turnstile, Upstash Redis rate limits, budget breaker), caching, and the manual fallback.
- Cross-site scripting reading local data. Mitigation: strict content-security policy and no third-party scripts beyond Turnstile.
- Over-decoration of the labels hurting speed. Mitigation: the entry form comes first, the labels serve it.
- Scope creep from the deferred list (including Map view). Mitigation: section 15 stays a list until the human reopens it.

## 18. Open questions for the human

Resolved in this revision:
- **Map view:** deferred to v2.
- **Bot protection & CSP:** Cloudflare Turnstile (`challenges.cloudflare.com`) is allowed in the strict CSP.
- **Visual identity & themes:** pocket ledger with verdict stamps confirmed; light and dark hex palettes defined in section 5.
- **$0 hosting & rate-limit stack:** Vercel Hobby + Upstash Redis Free + Cloudflare Turnstile.
- **Want to try list:** included in v1 (with `recommendedBy`, `recommendedNote`, and one-tap promotion to a tried entry).
- **Backup export in v1:** deferred to v2 (not included in v1).
- **Defaults:** INR (`₹`) currency by default; home city configured in Settings (not hardcoded).
- **AI key mode:** server-side key only (no bring-your-own-key option; exclusively personal use).
- **Repo name:** `Worth It` (slug: `worth-it`).
- **AI provider:** Google Gemini API free tier (via Google AI Studio).

Still open (`ASK` before deploy / Phase 4):

1. GitHub / Vercel / Upstash / Cloudflare account handles (to link the repo, preview deploys, and Phase 4 secrets).
