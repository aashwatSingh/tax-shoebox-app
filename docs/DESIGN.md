# Tax Shoebox Web — Design Doc

Status: **Stage 1 built; the `/app` screens (demo mode) built 2026-12-17;
visual language moved to the Obsidian system 2026-12-21.**

> **Revision, 2026-12-21 — Obsidian.** The walnut, oak and brass materials are
> replaced by a new design system: obsidian and bone, violet light, a pink
> signal, oversized Archivo Expanded type, mono file-path labels, square
> corners and bracketed buttons. Layout, copy, routes and behavior did not
> change. Token names stayed (they are roles). §2, §3, §4, the landing half of
> §6 and §9 below are current; the two older notes are kept for history.
>
> This deliberately drops two rules of the original brief: "no gradients or
> glow" (violet light is now the one decorative element, on the landing hero,
> tiles and closing blocks only) and "one type family" (there are three, each
> with one job).

> **Revision, 2026-12-17 — walnut.** Same template, new materials: the green
> palette became walnut, honey oak and brass. Real wood grain appears only on
> the deep walnut surfaces (app sidebar, phone tab bar, the receipt "desk",
> closing blocks), drawn in code as an SVG `feTurbulence` tile stretched along
> one axis — no image files, nothing to download. Everything else stays flat.
> Token *names* are roles, so `--forest*` became `--deep*` and `--lime*`
> became `--deep-cta*`. §2, §6 (app routes) and §9 below are current; the
> 2026-09-28 note that follows is kept for history.

> **Revision, 2026-09-28.** The original brief specified an umber/cobalt palette
> and Inter Tight. The direction then changed to take the aesthetic of the
> user's portfolio site (built with Codex; source in `Downloads\portfolio-site`,
> see its `DESIGN.md` and `src/styles/tokens.css`): a cool off-white page,
> near-black green ink, lime-green panels, Geist at medium weight, and a
> forest-green dark mode. §2, §3, §4, the marketing half of §6, and §9 below
> describe the **current** system and supersede the original text. §0, §1,
> the component list in §5, the app-route table in §6, §7 and §8 are unchanged.
>
> The philosophy of the original brief still holds and is what the portfolio
> already does: no gradients, glass or glow; one type family; hand-built
> primitives; content-first motion; contrast verified with a real calculation.

---

## 0. What I read before writing this

- `marketing/` in full — `app/layout.tsx`, `app/page.tsx`, `app/globals.css`,
  `app/actions.ts`, `components/{WaitlistForm,ReceiptIllustration,Wordmark,
  ThemeToggle,ScrollReveal,FAQ}.tsx`, `package.json`.
- All 8 Supabase migrations (`0001`–`0008`) in full.
- `supabase/functions/{process-receipt,categorize-receipt,inbound-email,
  revenuecat-webhook}/index.ts` and `_shared/{types,emailParsers,cors}.ts`
  in full.
- The shelved iOS app's `scheduleC.ts` and `export.ts` (pure calculation
  logic, not UI) as a reference for what business logic already exists and
  can port directly.

I did not open `app/` (the Expo app) beyond those two calculation files, per
"do not port from it wholesale, do not preserve its patterns out of
loyalty." Its existence only matters as a source of already-solved business
logic and a reminder of what the backend already had to support.

---

## 1. Backend audit — what carries over, what doesn't fit

**Carries over untouched, zero web-specific issues:**
- `profiles`, `categories` (20 seeded Schedule C lines — real IRS line
  numbers, not placeholders), `receipts`, `receipt_line_items`,
  `income_entries`, `vendor_cache` + `bump_vendor_cache` RPC,
  `receipts_with_category` view. All RLS, all keyed on `auth.uid()`, none of
  it assumes a native client.
- `process-receipt` (Mindee OCR) and `categorize-receipt` (vendor-cache →
  Claude Haiku cascade) — both are pure HTTP Edge Functions invoked by
  `receipt_id`. A web client calling them looks identical to a native
  client calling them. `normalizeVendor()` lives in `_shared/types.ts`,
  shared by both functions already — no duplication to worry about on web.
- `email_addresses` + `ensure_email_address()` RPC + the `inbound-email`
  function + `_shared/emailParsers.ts` (Amazon/Uber/Lyft/DoorDash/Apple/
  Stripe parsers plus a generic fallback). This is §1.4's entire ingress
  path, already fully built and provider-agnostic. Nothing to change here
  except surfacing it prominently in the UI, which it currently isn't (the
  iOS app buried it in Settings).
- Storage bucket (`receipts`, private, signed URLs, 10MB/file, RLS scoped
  to `{user_id}/...` path prefix) — works identically for a browser upload
  as a native one.

**Doesn't fit — needs a decision or a small migration:**

| Item | Issue | Proposal |
|---|---|---|
| `subscriptions.rc_app_user_id` | RevenueCat-specific column name | Additive migration: add `stripe_customer_id`, `stripe_subscription_id`. Don't rename/drop the RC column — costs nothing to leave it. **Moot for now** — see below. |
| `revenuecat-webhook` function | Talks RevenueCat's event shape | Not touched yet. Per the most recent decision in this repo's history (`PAYMENTS_ENABLED = false` in the shelved iOS app), payments are deferred. I'm treating billing as **out of scope for the web build** until told otherwise — no Stripe integration in this pass. `/app/settings` gets a static "Free while in beta" line, no billing UI. |
| `mileage_trips` (GPS lat/lng, start/end address, background-trip columns) | No browser API does background GPS trip detection. This was already cut on iOS for the same reason (background location is Apple's most-scrutinized permission, thresholds were never validated). | **Not in the route map below.** Same cut, same reasoning, now also technically impossible on web without a native shell. Table stays, unused — flag for a possible future "manual trip entry" feature, not a v1 web route. |
| `profiles.push_token`, `notification_preferences` | Expo push token, mobile-specific | Dead weight for web. Leave the columns (cheap), never write to them from web. |
| `waitlist_signups` | Pre-launch email capture table | Once `/sign-up` is real, this table's job is done. Leaving it as-is; not worth a migration to remove it. |
| `revenuecat-webhook`'s `REVENUECAT_WEBHOOK_AUTH` secret | N/A while billing is deferred | No action. |

**One thing worth flagging, not deciding myself:** the seeded categories
include `Car & Truck Expenses` (line 9) and the shelved app's `scheduleC.ts`
had a standard-mileage-rate lookup table. With `mileage_trips` out of scope,
a web user's only path to a vehicle deduction is the actual-expense method
via receipts (gas, repairs, insurance) — which already works with zero
changes. I'm not building a manual mileage-log UI in this pass since it
wasn't in your route list; say so if you want one.

---

## 2. Design tokens

Plain CSS custom properties in `marketing/app/globals.css` (the marketing site
never used Tailwind, so there is no `@theme` block — `:root` is the one source
of truth). Every pair below was checked with a luminance calculation (§9), not
by eye.

| Token | Light | Dark | Use |
|---|---|---|---|
| `--bg` | `#ededed` | `#050505` | page (bone / obsidian) |
| `--bg-sunk` | `#e2e2e4` | `#0c0c0e` | table headers, skeletons |
| `--surface` | `#f7f7f7` | `#0c0c0e` | inputs, cards, menus |
| `--surface-raised` | `#ffffff` | `#141417` | reserved |
| `--text` | `#050505` | `#ededed` | headings and body (one ink) |
| `--text-muted` | `#505056` | `#b4b4b9` | secondary text, **placeholders** |
| `--text-faint` | `#5c5c63` | `#96969c` | labels and metadata |
| `--line` | `#cbcbd0` | `#262629` | decorative 1px lines |
| `--line-strong` | `#a2a2a8` | `#4a4a50` | table rules, menus |
| `--line-input` | `#76767c` | `#6e6e75` | form-control and button boundary (needs 3:1) |
| `--accent` | `#be005f` | `#ff0080` | the signal: links, focus, active, the wordmark period |
| `--accent-wash` | `#e2d2f6` | `#240046` | suggestion chip, selected state (violet) |
| `--wash` / `--wash-ink` | `#240046` / `#ededed` | same | small violet fills |
| `--deep` (+ `-ink`, `-muted`, `-line`) | `#050505` … | same | sidebar, tab bar, desk, closing blocks: black in both themes |
| `--deep-cta` / `--deep-cta-ink` | `#ff0080` / `#050505` | same | the one pink button on a black block |
| `--volt` / `--signal` | `#8b00ff` / `#ff0080` | same | light: blooms, tiles, glitch slices. Never text |
| `--chart` / `--chart-track` | `#7600d9` / `#dcdce0` | `#8b00ff` / `#1c1c20` | the one data color |
| `--positive` | `#006842` | `#3ddc97` | **confirmed deductible only** |
| `--warn` | `#a86200` | `#ffb800` | icon fill only |
| `--warn-text` | `#7d4c00` | `#ffb800` | **needs review**, as text |
| `--negative` | `#ba1226` | `#ff5c6c` | a real error only |

**Surfaces with light in them.** `.ts-deep` (closing blocks, the receipt desk)
is obsidian with a violet bloom in one corner. `.ts-tile` (feature tiles, the
"waiting on you" panel) adds scanlines. `.ts-bloom` is the still picture behind
the hero's smoke. A component that sets its own `background` shorthand wipes
these out — use `background-color` next to these classes.

**`.ts-night`** keeps a block on the dark tokens whatever the page theme is. The
hero, tiles, sidebar and tab bar use it, so their buttons and text need no
special cases in light mode.

**Paper.** The receipt slip on the review screen is the one fixed-color object
(`#f4f4f2` paper, `#111113` ink) in both themes, because paper is paper.

Rules that carry over from the brief and are enforced by how the tokens are
used: semantic colors each mean one thing; `--warn` never renders as text
(`--warn-text` does); `--text-faint` is for labels and metadata, `--text-muted`
is the placeholder color.

**Themes.** With no saved choice the page follows `prefers-color-scheme`. The
header button saves an explicit `light`/`dark` to `localStorage`, and a tiny
inline script in `app/layout.tsx` applies it before first paint (no flash). The
attribute lives on `<html>` — a wrapper element would silently do nothing.

**Shape.** Square corners everywhere. Surfaces are flat: a 1px line and a fill.
Only floating layers (menu, dialog, toast) cast a shadow. A static film grain
(`.ts-grain`) covers the page at 5% and is skipped in print.

**Two registers, one system.** The landing page is loud: smoke, chrome type,
tiles. In-app screens stay quiet: black or bone, hairlines, one big title, and
pink only on links, focus, the active nav item, counts and the hover state of
the primary button. The primary button is ink-filled and turns pink on hover.

---

## 3. Typography

**Archivo** (variable, width axis), **JetBrains Mono** and **Instrument Serif
Italic** through `next/font/google`, which downloads them at build time and
serves them from this site, so the CSP's `font-src 'self'` holds.

```
Display  min(11.2vw, 10.4rem)                 900 expanded  -0.035em  leading 0.88   landing hero only
H1       clamp(2.1rem, 1.2rem + 3.6vw, 4.75rem)  900 expanded  -0.035em  leading 0.94
H2       clamp(1.6rem, 1.2rem + 1.7vw, 2.8rem)   900 expanded
H3       clamp(1.05rem, 1rem + 0.3vw, 1.25rem)   800 expanded  -0.02em
Figure   .ts-figure, 900 expanded, tabular       the year total, large money
Editorial .ts-editorial, Instrument Serif Italic  one line of prose per screen
Body     1rem 400 / 1.65      Small 0.875rem
Label    JetBrains Mono 0.75rem, +0.12em, uppercase — labels, buttons, table heads
Mono     JetBrains Mono 0.875rem — IDs, never money
```

Headings are uppercase through CSS, so the markup and screen readers keep the
normal case. Every page and landing section opens with a file-path label on a
hairline, `01 // /overview` (`.ts-label .ts-path`), which names a real place:
the index is the nav order. Every monetary value, date and quantity is
`font-variant-numeric: tabular-nums`, applied inside `Money` so call sites
can't forget it.

Buttons are bracketed with `::before`/`::after`. The brackets carry empty CSS
alt text (`content: '[' / ''`), otherwise a screen reader reads them out as part
of the button's name. Small and plain buttons have none.

---

## 4. Motion

Exponential ease-out, `cubic-bezier(0.16, 1, 0.3, 1)`; 120/240/400ms tiers.
Content is always visible without JavaScript and without animation support —
motion only adds to a default that already works.

- **Smoke** (landing hero): a WebGL shader in `components/smoke.ts`, no
  dependencies. It draws at 60% resolution, pauses offscreen and in hidden tabs,
  and does not start without a GPU, with Save-Data or with reduced motion; the
  `.ts-bloom` picture stays instead. To force it in a headless browser set
  `localStorage["smoke:gl"] = "force"`.
- **Glitch** (`Glitch`, `.ts-glitch-host`): two pink and violet slices, 600ms,
  once per hover or focus. Page titles split and settle once on arrival
  (420ms). Nothing glitches on its own.
- **Pulse**: the small pink "live" square is the only looping animation in the
  app.
- Feature tiles and the sample ledger reveal on scroll with
  `animation-timeline: view()` where supported, starting at `opacity: 0.6` — a
  deliberate floor so a full-page screenshot, print, or reader mode can never
  show a blank section.
- The FAQ is native `<details>`: keyboard, screen-reader and no-JS behavior come
  free, closed content is genuinely hidden from assistive tech.

App motion is confirmation, not decoration: the deduction total counts up over
240ms in tabular figures (`DeductionTotal`), chart bars grow once.
`prefers-reduced-motion: reduce` collapses every duration and disables smooth
scrolling, including changes made during a visit.

---


## 5. Component inventory (`src/design/`)

Built before any route work, each with a state in a dev-only `/kitchen-sink`
route (not linked from nav, not indexed).

**Foundations:** `Text`, `Money` (tabular, currency + sign aware — every
dollar amount in the product goes through this, never a raw
`{amount}`), `Surface`, `Separator`, `Stack`/`Inline`, `Skeleton`.

**Controls:** `Button` (primary/secondary/plain/destructive — one primary
per view), `Field`, `Select`, `Toggle`, `SegmentedControl`, `Dialog`,
`Sheet`, `Menu`, `Toast`, `CommandPalette`.

**Domain:** `Dropzone`, `ReceiptThumb`, `ExpenseRow`, `ExpenseTable`,
`CategoryPill`, `ConfidenceIndicator`, `DeductionTotal`, `EmptyState`,
`FilterBar`.

Shape and surfaces: see §2 — square corners, flat 1px lines, shadows only on
floating layers. No side-stripe borders. Semantic z-index scale. Popover/portal
for anything that can sit inside a scrollable container.

Added during the restyle: **`FeaturePanel`** (a violet tile with one huge word,
for marketing) and **`ThemeToggle`** (icon and label swap in pure CSS from the
document's theme, so server and first client render match).

---

## 6. Route map

### App routes (authenticated — Restrained)

**Built 2026-12-17, in demo mode.** The screens run entirely in the browser:
`src/lib/demo/store.ts` keeps receipts in `localStorage` (`shoebox.demo.v1`)
and images in IndexedDB, seeded with 47 sample receipts for a freelance
photographer. Uploads are stored but not read; the UI says so. All money math,
filters, Schedule C totals and CSV export are pure functions in
`src/lib/ledger/` with unit tests, so they carry over unchanged when the store
is swapped for Supabase. **The switch point** is `useLedger()` and its writers
(`addReceipts`, `updateReceipt`, `removeReceipt`, `restoreReceipt`): replace
those with Supabase queries + `process-receipt`, keep the views.

| Built route | What it does |
|---|---|
| `/app` | Year total as a confident line of type, a violet "waiting on you" panel, Schedule C bars (top 6 + "N more lines"), a monthly column chart with a table view, latest receipts, black closing block → Export. |
| `/app/receipts` | URL-driven filters (search, status, category, year; `/` focuses search), a real `<table>` grouped by month with subtotals; rows become two-line cards under 48rem with table roles kept. |
| `/app/receipts/[id]` | The receipt on a black desk beside the form. Suggestion chip with "Use it" (live keyword guesser stands in for `categorize-receipt`), meals 50% helper, inline validation, Confirm → next unreviewed, delete with Undo, `J`/`K` when nothing is unsaved. |
| `/app/capture` | Drop zone, file picker, camera input (the main button on touch), paste anywhere in the app, drag anywhere in the window, forwarding address shown as an example. |
| `/app/export` | Schedule C table with deductible column, review warnings, summary CSV + per-receipt CSV (UTF-8 BOM, formula-injection-safe), print stylesheet for Save as PDF. |
| `/app/settings` | Theme (system/light/dark), restore samples / delete everything (dialog-confirmed), account and about. |

Layout: fixed black sidebar at ≥64rem; below that a sticky top bar and a
black bottom tab bar with safe-area padding (`viewportFit: 'cover'`). Toasts
rise above the tab bar; Undo toasts stay 8s and pause on hover/focus.

The original plan, kept for the backend wiring:

| Route | Backend it hits | Notes |
|---|---|---|
| `/app/capture` | `email_addresses`/`ensure_email_address()`, Storage upload, `process-receipt` | Whole-window dropzone, global paste handler, mobile camera input, forwarding address with copy button — all four ingress paths equal weight, per brief §1. Background upload queue, non-blocking. |
| `/app/receipts/[id]/review` | `receipts`, `receipt_line_items`, `categorize-receipt` | Receipt image as hero, fields beside it, low-confidence fields pre-focused in `--warning-text`. `J`/`K` to move between unreviewed receipts. |
| `/app/expenses` | `receipts_with_category` view | Real `<table>`, virtualized for 5,000-row target, grouped-by-month sticky subtotals, multi-select, URL-driven filters. |
| `/app/expenses/[id]` | `receipts`, `categories` | Inline edit, no modal. Schedule C line in plain language, IRS line number secondary. |
| `/app` (summary) | `receipts_with_category`, `income_entries` | No hero-metric template — a confident line of type, a quiet category breakdown, quarterly estimate as a sentence. |
| `/app/categories` | `vendor_cache`, `bump_vendor_cache` | Learned rules made visible and correctable — this is the pipeline that already exists (`categorize-receipt`'s cascade), just surfaced. |
| `/app/export` | Ports `scheduleC.ts`/`export.ts` logic from the shelved app (pure functions, no RN dependency) | CSV + PDF, preview before generating. |
| `/app/settings` | `profiles`, `email_addresses`, account deletion RPC (`delete_own_account` from migration `0008`, already built for iOS and equally valid here) | No billing UI while `PAYMENTS_ENABLED` is off — static "free while in beta" line. Delete-account flow ports directly; it's already a Postgres RPC, not iOS-specific. |
| Onboarding | — | One receipt uploaded and categorized within 30s of signup. Forwarding address shown at the *end*. |
| Empty states | — | Per-list, written, no illustrations. |

### Marketing routes (unauthenticated — Committed)

| Route | Status |
|---|---|
| `/` | **Built (2026-09-28), restyled 2026-12-21:** smoke hero ("Receipts, sorted."), `01 // /ways-in` (four violet tiles: Drop, Paste, Snap, Forward), `02 // /what-you-get` (sample ledger built from the real primitives), waitlist block, `03 // /questions`. Copy was rewritten in September because the old waitlist copy ("Closed Beta · Spring 2026", "Launching iOS first", unsourced statistics) was no longer true; claims were kept to what the backend actually does. |
| `/pricing` | Not built. Billing is deferred, so this is omitted until there is something honest to say. |
| `/security` | Not built. Honest, specific: RLS, private bucket + signed URLs, what Mindee/Anthropic/Postmark each see (`SHIP_BLOCKERS.md` §3 already enumerates this). |

**What happened to the old marketing components:** `Wordmark` was redrawn as
"SHOEBOX." with a pink period;
`ThemeToggle` moved into `src/design/` and lost its emoji; `FAQ` became native
`<details>` rows; `WaitlistForm` was re-skinned for the black block and kept
its `joinWaitlist` server action; `ScrollReveal` and `ReceiptIllustration` were
deleted. The tracked-uppercase eyebrow class, ghost numerals, identical stat
cards, stripe-gradient edge and paper-grain texture are gone.

Small mono labels and section indices are used here because they label real things (sections,
Schedule C lines), which is different from the decorative eyebrow-over-every-
heading pattern the original brief rejected.

---

## 7. PWA / mobile web

Manifest + icons + standalone display + offline shell, per brief §1.3 and
§8. This is what recovers most of what the iOS app gave up, so treating it
as core scope, not a stretch goal.

---

## 8. Open decisions — not mine to make

1. **Billing.** Treating it as fully out of scope for this build (matches
   the `PAYMENTS_ENABLED = false` decision already made). Confirm that's
   still right before I build a `/pricing` page around it either way.
2. **Vehicle/mileage deduction.** Not in the route map — say so if that's
   wrong.
3. **`/pricing` route** — build it now with "free during beta" framing, or
   skip it entirely until billing exists?

---

## 9. Contrast verification

Computed with a real sRGB → linear → WCAG relative-luminance calculation
(scratch scripts, not eyeballed). Thresholds: 4.5:1 text, 3:1 non-text UI.

Obsidian palette, 2026-12-21 (72 pairs checked, all pass):

```
LIGHT                     on bg   on surface  on bg-sunk
text                      17.41   19.02       15.75
text-muted (placeholder)   6.84    7.47        6.19
text-faint (labels)        5.67    6.19        5.13
accent (links)             5.35    5.84        4.84
warn-text                  6.17    6.75        5.59
negative                   5.60    6.12        5.07
positive                   5.86    6.41        5.31
line-input (needs 3)       3.86    4.21
warn icon (needs 3)                4.44
chart (needs 3)                    7.07
on-accent / accent 6.26     bg / text (primary button) 17.41     text / accent-wash 14.35

DARK                      on bg   on surface  on bg-sunk
text                      17.41   16.69       16.69
text-muted (placeholder)   9.87    9.46        9.46
text-faint (labels)        6.93    6.64        6.64
accent (links)             5.40    5.18        5.18
warn-text                 11.75   11.27       11.27
negative                   6.79    6.51        6.51
positive                  11.53   11.06       11.06
line-input (needs 3)       4.03    3.86
warn icon (needs 3)               11.27
chart (needs 3)                    3.30
on-accent / accent 5.40     bg / text (primary button) 17.41     text / accent-wash 15.42

OBSIDIAN (--deep, same in both themes)
deep-ink 17.41   deep-muted 8.37   pink (deep-cta) 5.40   deep-cta-ink / pink button 5.40
wash-ink / wash 15.42
```

`--volt` on obsidian is about 3.4:1, enough for bars and shapes but not for
text, which is why nothing is ever written in violet.

---


## Next steps

The app screens exist and work end to end in demo mode (§6). What remains:
a real Supabase project, sign-in, and swapping the demo store for queries at
the switch point in §6; then `/app/categories` (learned vendor rules),
onboarding, the PWA manifest (§7) and `/security`.
