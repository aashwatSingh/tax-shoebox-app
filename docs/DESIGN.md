# Tax Shoebox Web — Design Doc

Status: **Stage 1 built; visual language revised 2026-09-28; walnut palette and
the `/app` screens (demo mode) built 2026-12-17 on branch `wood-theme-app`.**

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
of truth). Values come from the portfolio's `tokens.css`; the additions are the
semantic colors it never needed and a darker input-border token. Every pair
below was checked with a luminance calculation (§9), not by eye.

| Token | Light | Dark | Use |
|---|---|---|---|
| `--bg` | `#f6f3ef` | `#15100c` | page (warm paper / dark walnut) |
| `--bg-sunk` | `#ede7df` | `#0f0b08` | table headers, skeletons |
| `--surface` | `#fdfbf8` | `#1e1712` | inputs, cards, menus |
| `--surface-raised` | `#f6f3ef` | `#271e17` | reserved |
| `--text` | `#2b1d14` | `#f4ebe1` | headings and body (one ink) |
| `--text-muted` | `#67554a` | `#cbb9a7` | secondary text, **placeholders** |
| `--text-faint` | `#725f50` | `#b3a08d` | labels and metadata |
| `--line` | `#e2d9ce` | `#382b21` | decorative 1px lines |
| `--line-strong` | `#c7b8a6` | `#5a4636` | hover borders, button outlines |
| `--line-input` | `#8c7864` | `#7e6853` | form-control boundary (needs 3:1) |
| `--accent` | `#87621d` | `#e3bb68` | links, focus ring, hover, the wordmark period (brass) |
| `--accent-hover` | `#6c4d14` | `#f0cd88` | |
| `--accent-wash` | `#efdfba` | `#3b2c15` | suggestion chip, selected state |
| `--wash` / `--wash-ink` | `#d9a862` / `#2f1d0e` | same | honey-oak panels (both themes) |
| `--deep` (+ `-ink`, `-muted`, `-line`) | `#2a1b12` … | `#2d1d13` … | walnut: sidebar, tab bar, desk, closing blocks |
| `--deep-cta` / `--deep-cta-ink` | `#e2b65e` / `#24170b` | same | brass button on walnut |
| `--chart` / `--chart-track` | `#9b6f25` / `#efe6d8` | `#b8873f` / `#2c2219` | the one data color (validated, see §9) |
| `--positive` | `#2f6a3e` | `#7fcf95` | **confirmed deductible only** |
| `--warn` | `#c8661a` | `#f0a35e` | icon fill only |
| `--warn-text` | `#9b4a08` | `#f0a35e` | **needs review**, as text |
| `--negative` | `#a3302a` | `#f2958a` | a real error only |

**Wood grain.** `--grain-h` / `--grain-v` are data-URI SVG tiles (1200×600 and
600×1200): `feTurbulence` `fractalNoise` with a stretched `baseFrequency`
(`0.0028 0.105`), two `feColorMatrix` layers (dark streaks and light figure),
`stitchTiles` so the tile repeats without seams. `.ts-walnut` / `.ts-walnut-v`
put a tile over `--deep`. Grain never goes under body copy on light surfaces.
A component that sets its own `background` shorthand will wipe the grain out —
use `background-color` next to these classes.

**Paper.** The receipt slip on the review screen is the one fixed-color object
(`#fbf8f1` paper, `#2f2620` ink) in both themes, because paper is paper.

Rules that carry over from the brief and are enforced by how the tokens are
used: semantic colors each mean one thing; `--warn` never renders as text
(`--warn-text` does); `--text-faint` is for labels and metadata, `--text-muted`
is the placeholder color; no gradients anywhere except the skeleton shimmer.

**Themes.** With no saved choice the page follows `prefers-color-scheme`. The
header button saves an explicit `light`/`dark` to `localStorage`, and a tiny
inline script in `app/layout.tsx` applies it before first paint (no flash). The
attribute lives on `<html>` — a wrapper element would silently do nothing.

**Shape.** Radii: 4px tags, 6px inputs and buttons, 8px panels, pill only for
the availability chip. Surfaces are flat: a 1px line and a fill, no shadow.
Only floating layers (menu, dialog, toast) get a tight contact shadow.

**Two registers, one system.** Marketing uses the oak panels and the walnut
block at large scale. In-app screens stay quiet: `--bg`/`--surface`/`--bg-sunk`
plus the ink, with brass appearing only on links, focus, hover and the primary
action's hover state; walnut frames the screen (sidebar, tab bar) rather than
filling it. The primary button is ink-filled and turns brass on hover.

---

## 3. Typography

**Geist** (sans) and **Geist Mono**, self-hosted through Vercel's `geist`
npm package. (`next/font/google` cannot be used: Next 14.2.13's font list
predates Geist.) One family, medium weight for anything large.

```
Display  clamp(5.6rem, 12.6vw, 11.25rem)            500  -0.065em  leading 0.92   marketing hero only
H1       clamp(2.3rem, 1.82rem + 2.3vw, 4rem)       500  -0.04em   leading 1.05
H2       clamp(1.86rem, 1.58rem + 1.3vw, 2.8rem)    500  -0.035em  leading 1.1
H3       clamp(1.18rem, 1.1rem + 0.36vw, 1.38rem)   600  -0.018em  leading 1.2
Body-lg  1.0625rem 400 / 1.7      Body 1rem 400 / 1.65      Small 0.875rem
Caption  0.8125rem 500 (form labels)
Label    Geist Mono 0.75rem, +0.06em, uppercase — real metadata only
Mono     Geist Mono 0.875rem — IDs, never money
```

The portfolio's huge, tightly tracked, split-line headline is the marketing
hero; in-app screens start at H1. `Label` is used where it names a real thing
(a Schedule C line, a receipt ID, a section index like `01 /`), not as a
decorative eyebrow over every section. Every monetary value, date and quantity
is `font-variant-numeric: tabular-nums`, applied inside `Money` so call sites
can't forget it. `text-wrap: balance` on headings, `pretty` on prose, 68ch
measure on body copy.

---

## 4. Motion

Exponential ease-out, `cubic-bezier(0.16, 1, 0.3, 1)`; 120/240/400ms tiers;
nothing over 500ms; no bounce, no perpetual animation, no parallax, no scroll
hijacking. Content is always visible without JavaScript and without animation
support — motion only adds to a default that already works.

Built so far:

- The two hero lines rise in with a short stagger (CSS `@keyframes`).
- Feature panels and the sample ledger reveal on scroll with
  `animation-timeline: view()` where supported, starting at `opacity: 0.6` — a
  deliberate floor so a full-page screenshot, print, or reader mode can never
  show a blank section. Where unsupported, nothing animates.
- Link arrows nudge on hover/focus; the theme icon rotates; buttons press to
  `scale(0.98)`; colors cross-fade over 240ms.
- The FAQ is native `<details>`: keyboard, screen-reader and no-JS behavior come
  free, closed content is genuinely hidden from assistive tech.

App-route motion (planned) is confirmation, not decoration: the deduction total
counts up over 240ms in tabular figures (`DeductionTotal`, built), uploads
settle into their row, row deletion collapses. `prefers-reduced-motion: reduce`
collapses every duration and disables smooth scrolling, including changes made
during a visit.

The old `ScrollReveal` (an `IntersectionObserver` that held sections at
`opacity: 0` until JS ran — exactly the blank-section anti-pattern) has been
deleted.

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

Radii and surfaces: see §2 — 4/6/8px, flat 1px lines, shadows only on
floating layers. No side-stripe borders. Semantic z-index scale. Popover/portal
for anything that can sit inside a scrollable container.

Added during the restyle: **`FeaturePanel`** (the portfolio's lime project card,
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
| `/app` | Year total as a confident line of type, an oak "waiting on you" panel, Schedule C bars (top 6 + "N more lines"), a monthly column chart with a table view, latest receipts, walnut closing block → Export. |
| `/app/receipts` | URL-driven filters (search, status, category, year; `/` focuses search), a real `<table>` grouped by month with subtotals; rows become two-line cards under 48rem with table roles kept. |
| `/app/receipts/[id]` | The receipt on a walnut desk beside the form. Suggestion chip with "Use it" (live keyword guesser stands in for `categorize-receipt`), meals 50% helper, inline validation, Confirm → next unreviewed, delete with Undo, `J`/`K` when nothing is unsaved. |
| `/app/capture` | Drop zone, file picker, camera input (the main button on touch), paste anywhere in the app, drag anywhere in the window, forwarding address shown as an example. |
| `/app/export` | Schedule C table with deductible column, review warnings, summary CSV + per-receipt CSV (UTF-8 BOM, formula-injection-safe), print stylesheet for Save as PDF. |
| `/app/settings` | Theme (system/light/dark), restore samples / delete everything (dialog-confirmed), account and about. |

Layout: fixed walnut sidebar at ≥64rem; below that a sticky top bar and a
walnut bottom tab bar with safe-area padding (`viewportFit: 'cover'`). Toasts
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
| `/` | **Built (2026-09-28)** in the portfolio's layout: split-line hero ("Receipts, sorted."), `01 / Four ways in` (four lime panels: Drop, Paste, Snap, Forward), `02 / What you get` (a real semantic `<table>` built from `Money`, `CategoryPill` and `ConfidenceIndicator`, labeled sample data), a forest-green waitlist block, and `03 / Questions`. Copy was rewritten because the old waitlist copy ("Closed Beta · Spring 2026", "Launching iOS first", unsourced statistics) was no longer true; claims were kept to what the backend actually does. |
| `/pricing` | Not built. Billing is deferred, so this is omitted until there is something honest to say. |
| `/security` | Not built. Honest, specific: RLS, private bucket + signed URLs, what Mindee/Anthropic/Postmark each see (`SHIP_BLOCKERS.md` §3 already enumerates this). |

**What happened to the old marketing components:** `Wordmark` was redrawn as
"shoebox." with an accent period (echoing the portfolio's `as.`);
`ThemeToggle` moved into `src/design/` and lost its emoji; `FAQ` became native
`<details>` rows; `WaitlistForm` was re-skinned for the forest block and kept
its `joinWaitlist` server action; `ScrollReveal` and `ReceiptIllustration` were
deleted. The tracked-uppercase eyebrow class, ghost numerals, identical stat
cards, stripe-gradient edge and paper-grain texture are gone.

Note on the portfolio reference: it does use small mono labels and `01 /`
section indices. They are kept here because they label real things (sections,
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

Walnut palette, 2026-12-17 (78 pairs checked, all pass):

```
LIGHT                     on bg   on surface  on bg-sunk
text                      14.73   15.78       13.27
text-muted (placeholder)   6.38    6.83        5.75
text-faint (labels)        5.47    5.86        4.93
accent (links)             5.00    5.36        4.51   <- tightest pair
warn-text                  5.62    6.02        5.06
negative                   6.30    6.75        5.67
positive                   5.84    6.25        5.26
line-input (needs 3)       3.81    4.08        3.43
warn icon (needs 3)        3.53    3.79
on-accent / accent 5.53     bg / text (primary button) 14.73
wash-ink / wash (oak panel) 7.47    text / accent-wash 12.37

DARK                      on bg   on surface  on raised
text                      16.03   15.02       13.87
text-muted                 9.93    9.30        8.59
text-faint                 7.50    7.02        6.49
accent                    10.41    9.75        9.01
warn-text                  9.09    8.52        7.87
line-input (needs 3)       3.59    3.36        3.11

WALNUT (flat --deep)      light   dark
deep-ink                  14.22   13.86
deep-muted                 8.62    8.40
brass (deep-cta)           8.77    8.55
deep-cta-ink / brass button 9.22
waitlist field border #7d6d60 / walnut 3.33 (needs 3)
```

**Over the grain.** Text on `.ts-walnut` sits over light streaks too, so it was
measured against pixels sampled from rendered screenshots of bare wood
(sidebar and landing waitlist block, both themes). Against the 99th-percentile
grain pixel: deep-ink ≥ 9.7, deep-muted ≥ 5.9, brass ≥ 6.0. Against the single
brightest streak pixel: deep-ink 7.4, brass 4.58, deep-muted 4.49 — a hair
under 4.5 on one pixel row, so muted text on walnut is kept to short helper
lines.

**Chart color.** `--chart` was run through the dataviz palette validator:
`#9b6f25` on the light surface and `#b8873f` on the dark one pass lightness
band, chroma floor and contrast. (`#d9a862`, the oak panel color, failed the
dark lightness band, which is why bars aren't panel-colored.)

---


## Next steps

The app screens exist and work end to end in demo mode (§6). What remains:
a real Supabase project, sign-in, and swapping the demo store for queries at
the switch point in §6; then `/app/categories` (learned vendor rules),
onboarding, the PWA manifest (§7) and `/security`.
