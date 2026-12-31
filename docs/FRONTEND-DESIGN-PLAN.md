# Worth It (Verdict) — Frontend Design Plan

*Hand-off specification for any frontend/UI agent building or prototyping the Verdict ("Worth It") interface. Covers visual identity, component grammar, screen-by-screen layouts, motion, accessibility, and strict anti-template guardrails.*

---

## 1. Design Thesis & Surface Mode

- **Product:** A personal pocket ledger for things you try (restaurants & dishes, perfumes, places, drinks, things you own, and custom collections) built so answering *"where should we go?"* or *"what should I order?"* takes **under 10 seconds**.
- **Visual metaphor:** A physical **pocket ledger of verdicts**. Every item wears a category-specific paper label, and every opinion lands as an **ink stamp** (`Go`, `Maybe`, `Skip`).
- **Surface mode (`Operate`):** Scanability, speed, and consistent controls outrank ornament. Delight lives in two places only—the **five physical label forms** and the **verdict stamp landing**. Everywhere else, the UI gets out of the way.
- **v1 scope boundaries (do not design UI for these):**
  - No user accounts, login screens, or multi-device sync UI.
  - No Map view, pin picker, or map tiles (deferred to v2).
  - No JSON/CSV export or backup download buttons (deferred to v2).
  - No Bring-Your-Own-Key (BYOK) field in Settings (shared server-side Gemini key only).
  - Include **Want to try** items (`recommendedBy`, `recommendedNote`, one-tap `"Tried it"` promotion).

---

## 2. Locked Design Tokens (Light & Dark)

Do not invent new accent colors or switch to cold SaaS grays. Tokens live in `src/design/tokens.ts` and `src/app/globals.css`.

### Light Theme ("Paper")
| Role | Hex | Usage |
|---|---|---|
| Paper | `#F5EFE2` | App canvas background |
| Elevated Card | `#FBF7EE` | Forms, sheets, input surfaces |
| Hairline / Perforation | `#D8CEB8` | Dashed dividers, perforated edges |
| Ink | `#1B1A17` | Primary text, focus outlines |
| Muted Ink | `#5B5548` | Dates, metadata, secondary hints |
| **Go** stamp | `#2F7D4F` | Circle + check |
| **Maybe** stamp | `#D89B2B` | Diamond + tilde |
| **Skip** stamp | `#B5382E` | Square + cross |

**Light Label Surfaces & Accents:**
- Restaurants (*Receipt*): surface `#EDE3CC`, accent `#6B5D44`
- Perfumes (*Bottle tag*): surface `#D9A5A0`, accent `#6D3E3A`
- Places (*Ticket stub*): surface `#3A5A8C`, accent `#EDE3CC` *(keep body text high-contrast on dark ticket blue or use `#3A5A8C` as stub header/band over `#FBF7EE` card body)*
- Drinks (*Coaster*): surface `#B58B5A`, accent `#3B2816` *(or warm kraft band/border `#B58B5A` framing `#FBF7EE` card body so body text stays ≥ 4.5:1)*
- Things I Own / Custom (*Plain tag*): surface `#EAE2D0`, accent `#5B5548`

> **Contrast rule for Light Ticket (`#3A5A8C`) & Coaster (`#B58B5A`):** Never set dark ink (`#1B1A17`) or `#2F7D4F` / `#B5382E` stamps directly on `#3A5A8C` or `#B58B5A` fills. Either invert text to `#F5EFE2` on saturated bands/headers or apply the accent as a bold left/top band, frame, or stamp-pad tint over a `#FBF7EE` / `#F5EFE2` reading surface so every stamp and label passes WCAG AA (`>= 4.5:1`).

### Dark Theme ("Pocket Ledger Night")
Every foreground and stamp token below is WCAG AA (`>= 4.5:1`) verified across all dark label surfaces:

| Role | Hex | Usage |
|---|---|---|
| Paper | `#191714` | App canvas background |
| Elevated Card | `#221F1B` | Flat cards, forms, sheets (no glass blur) |
| Hairline / Perforation | `#36312A` | Dashed dividers, perforated edges |
| Ink | `#EFE7D6` | Primary text |
| Muted Ink | `#A89F8D` | Metadata, dates, secondary hints |
| **Go** stamp | `#58B87E` | Circle + check |
| **Maybe** stamp | `#E6B045` | Diamond + tilde |
| **Skip** stamp | `#EC756A` | Square + cross |

**Dark Label Surfaces & Accents:**
- Restaurants (*Receipt*): surface `#28241D`, accent `#CBBFA4`
- Perfumes (*Bottle tag*): surface `#2E2222`, accent `#CFA09B`
- Places (*Ticket stub*): surface `#1C2533`, accent `#7A9DCF`
- Drinks (*Coaster*): surface `#2B2219`, accent `#C49B68`
- Things I Own / Custom (*Plain tag*): surface `#24221E`, accent `#A89F8D`

---

## 3. Typography & Materiality

### Three Self-Hosted Families (Max)
Already installed via `@fontsource` (zero runtime external requests):
1. **`Courier Prime` (`--font-label-family`):** Label headers, category kickers, stamps, prices (`tabular-nums`), receipt itemization, metadata tags.
2. **`Newsreader` (`--font-notes-family`):** One-line verdict reasons, visit notes, narrative descriptions (`65–75ch` max line measure).
3. **`IBM Plex Sans` (`--font-ui-family`):** Form inputs, filter controls, buttons, settings, dense structured specs (`tabular-nums` for numbers and dates).

### Type Scale
Use a tight fixed `rem` scale (`1.125–1.2` step ratio—no giant marketing hero `clamp()` headings):
- Micro label / stamp kicker: `0.75rem` (`12px`), uppercase, `tracking-[0.14em]`
- Meta / secondary / badge: `0.8125rem` (`13px`)
- UI body / input: `0.9375rem`–`1rem` (`15–16px`, prevents iOS auto-zoom on input focus)
- Prose note (`Newsreader`): `1.0625rem` (`17px`), `line-height: 1.55`
- Item / label title: `1.25rem`–`1.5rem` (`20–24px`)
- Page title: `1.75rem` (`28px`)

### Tactile Texture Restraint
- Subtle paper grain, dashed tear perforations, punched eyelets, and slight stamp rotation (`-2deg` to `+1.5deg`) belong **only on category labels and verdict stamps**.
- Navigation bars, filter chips, form inputs, and settings rows stay flat, sharp, and ultra-legible.

---

## 4. Shared Component Vocabulary

Build these primitives once in `src/components/` and reuse them consistently across every screen:

### 4.1 `<CategoryLabel />` (5 Variants, 1 Underlying System)
All five share identical internal padding (`16px`–`20px`), title/area hierarchy, stamp slot (top-right), and footer metadata strip, differing only in physical paper cues:
1. **Receipt (Restaurants):** Serrated/dashed top & bottom tear rule, monospace `₹ price for two` line, compact inline preview of top `order again` / `skip` dishes.
2. **Bottle Tag (Perfumes):** Top-center eyelet ring motif, 3-line `Top / Heart / Base` note strip, optional `"Running low"` tag.
3. **Ticket Stub (Places):** Left/right semicircular cutout notches (`mask` or SVG notch) + dashed stub divider holding `best time` / `crowd` / `hidden gem`.
4. **Coaster (Drinks):** Thick kraft double-rule frame with `serving style` and `pairing` line.
5. **Plain Tag (Things I Own & Custom Collections):** Clipped top-left/right corner tag with `still happy?` reminder badge or user-chosen custom fields.

### 4.2 `<VerdictStamp />`
- **Shapes + Words (never color-only):**
  - `Go`: circle + check + `GO`
  - `Maybe`: diamond + tilde + `MAYBE`
  - `Skip`: square + cross + `SKIP`
  - `Want to try`: dashed-outline un-inked badge + `WANT TO TRY` (with `from <recommendedBy>`)
- **Optional Score:** If set (`1–10`), render as a plain tabular badge (`8/10`) next to the stamp—**never stars**.
- **Motion:** When a verdict is saved, the stamp lands with a `200ms` thud (`scale(1.18)` → `scale(0.97)` → `scale(1)`). Under `prefers-reduced-motion`, render immediately with zero scale bounce.

### 4.3 `<DishVerdictRow />`
- Compact ledger row for sub-items (`order again`, `fine`, `skip`) with crisp geometric icon + dish name + optional short note.
- No dropdown clutter: tapping cycles or selects among the 3 segmented states directly.

### 4.4 Controls, States & Feedback
- Every button, input, chip, and link defines explicit `default`, `hover`, `focus-visible` (`2px solid var(--ink)`), `active`, `disabled`, `loading`, and `error` states.
- Minimum touch target: **`44×44px`** on mobile.
- **No modal overuse:** Prefer inline expansion (e.g., dish add row, duplicate match banner, filter drawer) over stacked modals.
- **Undo bar:** Any delete/archive action shows a bottom non-blocking undo toast for `5s` (with accessible keyboard focus/dismiss).

---

## 5. Screen-by-Screen Blueprint

### 5.1 Home (`/`)
- **Top bar:** `Worth It` ledger wordmark, theme quick toggle (light/dark), Settings link.
- **Primary action row (one clear focal hero action):**
  - Primary CTA: **`+ Log Entry`** (opens fast entry form)
  - Secondary actions: **`Paste Messy Note`** (AI parser) and **`Answer Mode`** (`"Friend asking?"` 10-second picker)
- **Things I Own check-in banner (conditional):** Appears quietly at top when any owned item crosses its 1-month or 1-year check milestone (`"Still happy with Sony WH-1000XM5?"` → `Go / Maybe / Skip` or snooze).
- **Collection Shelf:** Horizontal wrap / 2-up shelf of physical label tabs (`Restaurants`, `Perfumes`, `Places`, `Drinks`, `Things I Own`, plus Custom Collections) showing item count + `Want to try` count.
- **Recent Entries:** Chronological ledger strip of recent `<CategoryLabel />` cards.
- **First-run state:** Pre-seeded with synthetic `isSample: true` entries across collections + a dismissible banner (`"Sample ledger loaded — explore or clear sample entries"`). Never show an empty dashboard on first launch.

### 5.2 Collection View (`/c/[slug]`)
- **Header:** Collection name, label style indicator, `+ Add to <Collection>`, edit custom fields (for custom collections).
- **Sticky filter & sort bar (synced to URL query params so views are bookmarkable):**
  - Verdict chips: `All`, `Go`, `Maybe`, `Skip`, `Want to try`
  - Search within collection, Tag chips, Sort (`Recent`, `Verdict`, `Price low–high`, `Price high–low`)
- **Grid/List:** 1-column on phone (`375px`), 2-column on tablet/desktop (`768px+`) with generous breathing room.
- **`Want to try` cards:** Show `recommendedBy` + `recommendedNote` and a single-tap **`Tried it`** button that opens the fast entry form pre-filled to promote the item.
- **Empty-filter state:** Plain copy explaining which filter hid results + 1-tap `Reset filters`.

### 5.3 Item Detail Page (`/item/[id]`)
- **Top Label Masthead:** Full `<CategoryLabel />` header with item name, area, category metadata, and prominent `<VerdictStamp />` (plus subtle `Override verdict` / `Clear manual override` control when overridden).
- **Restaurants front-loaded Dish Summary (above timeline):**
  - Two scannable columns/lists up front: **`Order Again`** and **`Skip`** (so answering a friend takes 2 seconds). `Fine` dishes live in the visit entries below.
- **Visit / Use Timeline:** Reverse-chronological entries showing date, price paid (`₹` tabular), who with, one-line reason, notes, dish verdicts, and compressed photos (up to 4 thumbnails, tap to view full size).
- **Actions:** `+ Log New Visit`, `Edit Item`, `Delete` (with Undo).

### 5.4 Fast Entry Form (`/add` or `?itemId=...&promote=true`)
- **Speed target:** **Under 10 seconds** for a basic entry.
- **Step-zero smart defaults:** Today's date, last used collection, last area, and tappable recent tags.
- **Required fields only at top:**
  1. **Item Name** (with live normalized match banner if an item with the same name exists in the collection: *"Zaika already exists — log a new visit?"*)
  2. **Status / Verdict:** Segmented stamp picker (`Go` | `Maybe` | `Skip` | `Want to try`) + optional 1-line reason.
- **Collapsible / progressive sections below:**
  - *Dishes / Sub-items* (quick inline `+ Add dish` with 1-tap `Order again / Fine / Skip`)
  - *Category details & price* (collection-specific fields)
  - *Photos* (canvas-compressed, EXIF-stripped, max 4)
- **Save feedback:** Plays the stamp thud animation and transitions cleanly to the Item page or Home.

### 5.5 Messy Note Parser (`/parse`)
- **Input view:** Large distraction-free ledger textarea (`"e.g. Zaika butter chicken great naan meh 600 for two, go with family"`), current default area/currency note, Cloudflare Turnstile widget (compact), **`Parse Note`** primary button, and subtle fallback link (`"Skip AI, fill manually"`).
- **Review view (side-by-side on `768px+`, stacked/collapsible original note on mobile):**
  - Left/Top: Original note text (read-only reference).
  - Right/Bottom: Editable structured fields (collection, item name, duplicate-match prompt if matched, date, price & coverage, verdict suggestion + reason, dish pills, tags, leftover notes).
  - Uncertain fields (e.g., `"meh"` mapped to `Maybe` or `Skip`) carry an amber dashed outline + plain cue (`"Check suggested verdict"`).
  - Multi-item notes present tabbed or stacked entry cards the user can confirm/drop individually.
- **Offline / rate-limit / breaker error:** Never dead-ends—opens `/add` directly with the raw note pre-filled in Notes and a plain banner explaining why.

### 5.6 Answer Mode (`/answer`)
- **Two clear tabs:** **`Find 3 Picks`** and **`Dish Search`**.
- **Find 3 Picks:**
  - Compact optional filter bar: `Collection`, `Occasion / Tags`, `Budget (₹)`, `Area`, `Vibe`.
  - **`Pick for us`** shuffle button (picks randomly among the top 3 matches under active filters with a crisp card highlight).
  - **Result cards (max 3):** Each shows the `<CategoryLabel />` summary, **`Why it matched`** line (tags, price fit, time since last visit, reason/dish strength), the person's own reason quote, and the **`Order Again`** dishes right on the card.
  - Excludes `want_to_try` items by default.
- **Dish Search:**
  - Single search input (`"butter chicken"`). Instant list of every restaurant whose latest verdict for that dish is `order again`, showing dish note, item verdict, last visit date, and price for two.

### 5.7 Settings (`/settings`)
- Clean single-column ledger form (`max-w-xl`):
  - **Appearance:** `System` / `Light` / `Dark`
  - **Defaults:** Currency (`INR ₹` default) and Home Area (user-entered text)
  - **Data & Privacy:**
    - Plain-English summary of storage: all entries & compressed photos stay in local IndexedDB on this device; only note text is sent to Google Gemini when using Parse Note; Cloudflare Turnstile protects the parser endpoint; no backup export in v1.
    - **`Clear Sample Data`** button (deletes only `isSample: true` records, with confirmation).
    - **`Erase All Data on This Device`** danger button (explicit confirmation step).

---

## 6. Responsive Layout & Breakpoints

- **Mobile (`375px` — primary design target):**
  - Single-column flow, `16px–20px` horizontal padding.
  - Sticky or thumb-friendly primary CTA (`+ Log Entry`) at bottom-right or clean top action bar without obscuring content.
  - No horizontal overflow; filter chips wrap cleanly or scroll cleanly with fade cues.
- **Tablet (`768px`):**
  - 2-column label grid in Collection View and Home Recent stream.
  - Side-by-side raw note vs. parsed review in `/parse`.
- **Desktop (`1280px`):**
  - Centered ledger canvas (`max-w-5xl` / `1024px`) with generous paper margin—**never** stretch cards edge-to-edge or add a left SaaS icon sidebar.

---

## 7. Hard Bans & Quality Gate (Agent Checklist)

Before marking any UI screen complete, the implementing agent must verify all of the following:

### Anti-Template Bans (Zero Tolerance)
- No dark glass (`backdrop-blur`), neon borders, or glowing cards.
- No gradient hero banners or decorative blobs.
- No grids of identical generic rounded-2xl SaaS cards (every collection must wear its physical label form).
- No star ratings (`★`) anywhere in the UI.
- No AI sparkle icons (`✨`) or "magic AI" copy.
- No emoji or stock icon illustrations for categories or empty states.
- No hover-lift (`translateY` + big drop shadow) on every element.

### Verification Checklist
1. **Logo-covered test:** Take screenshots at `375px`, `768px`, and `1280px` in both **Light** and **Dark** themes (`docs/design-log/`). With the `Worth It` / `Verdict` title hidden, is it unmistakably a physical pocket ledger with category labels and ink stamps?
2. **Accessibility floor:**
   - Semantic landmarks (`<header>`, `<nav>`, `<main>`, `<section>`), proper `<label>`/`<button>` usage.
   - Full keyboard navigation with visible focus rings (`:focus-visible`).
   - Every verdict communicates via word + SVG shape + color (never color alone).
   - Automated `axe` / Playwright checks pass with zero critical/serious contrast or ARIA violations.
3. **Speed check:** Can a user log a new item with name + verdict + 1 dish in under 10 seconds on mobile?
4. **CSP & privacy:** Zero third-party font/script calls other than Cloudflare Turnstile (`challenges.cloudflare.com`) on `/parse`.
