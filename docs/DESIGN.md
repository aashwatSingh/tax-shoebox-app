# Tax Shoebox Web — Design Doc

Status: **Stage 1 (tokens, primitives, landing page) built; visual language revised 2026-09-28.**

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
| `--bg` | `#f7f8fa` | `#111b16` | page |
| `--bg-sunk` | `#eef2ee` | `#0c140f` | table headers, skeletons |
| `--surface` | `#ffffff` | `#19271f` | inputs, cards, menus |
| `--surface-raised` | `#f7f8fa` | `#213328` | reserved |
| `--text` | `#19241f` | `#edf4ee` | headings and body (one ink, like the portfolio) |
| `--text-muted` | `#53635a` | `#b4c5b9` | secondary text, **placeholders** |
| `--text-faint` | `#617069` | `#a0b2a6` | labels and metadata |
| `--line` | `#d7ded9` | `#34483a` | decorative 1px lines |
| `--line-strong` | `#b1bfb5` | `#5e7867` | hover borders, button outlines |
| `--line-input` | `#7d8f84` | `#66806f` | form-control boundary (needs 3:1) |
| `--accent` | `#487621` | `#bbec88` | links, focus ring, hover, the wordmark period |
| `--accent-hover` | `#355c19` | `#d0ffab` | |
| `--wash` / `--wash-ink` | `#bbec88` / `#203d29` | same | lime panels (both themes) |
| `--forest` (+ `-ink`, `-muted`) | `#1b3026` … | same | closing call-to-action block |
| `--lime` / `--lime-ink` | `#b8f36a` / `#203025` | same | button on the forest block |
| `--positive` | `#1c7a4f` | `#6fd6a2` | **confirmed deductible only** |
| `--warn` | `#b97a0a` | `#e7c074` | icon fill only |
| `--warn-text` | `#8a5600` | `#e7c074` | **needs review**, as text |
| `--negative` | `#b3261e` | `#f2948c` | a real error only |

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

**Two registers, one system.** Marketing uses the lime panels and the forest
block at large scale. In-app screens stay quiet: `--bg`/`--surface`/`--bg-sunk`
plus the ink, with green appearing only on links, focus, hover and the primary
action's hover state. The primary button is ink-filled and turns green on hover.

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

```
LIGHT
text / bg                         15.05   text / surface                  15.99
text-muted / bg                    5.99   text-muted / surface (placeholder) 6.36
text-muted / bg-sunk               5.63
text-faint / bg                    4.90   text-faint / surface             5.21
text-faint / bg-sunk               4.61
accent / bg (links)                5.08   accent / surface                 5.40
white / accent (on-accent)         5.40   bg / text (primary button)      15.05
wash-ink / wash (lime panel)       8.78
warn-text / bg  5.79   / surface 6.16   / bg-sunk 5.44
warn (icon fill) / bg              3.38   (non-text, needs 3)
negative / bg   6.15   / surface 6.54   white / negative (button) 6.54
positive / bg   5.01   / surface 5.32   white / positive (toast)   5.32
line-input / bg 3.22   / white 3.42     (form boundary, needs 3)

FOREST BLOCK (both themes)
forest-ink / forest 12.83     forest-muted / forest 7.79    wash / forest 10.33
lime-ink / lime (button) 10.63    lime / forest 10.73
form border #8fa898 / forest 5.49    placeholder / input fill 6.90
text / input fill 11.36               error #ffb4ab / forest 8.26

DARK
text / bg 15.75   / surface 13.89   / surface-raised 11.97
text-muted / bg 9.75   / surface (placeholder) 8.60
text-faint / bg 7.90   / surface 6.97
accent / bg 12.97   / surface 11.45     on-accent / accent 12.06
warn-text / bg 10.22   / surface 9.02
negative / bg 7.88   / surface 6.95     on-negative / negative 8.09
positive / bg 9.91   / surface 8.74     on-positive / positive 9.36
line-input / surface 3.61   / bg 4.10
```

Everything passes. The one value that failed on first try was the input
border: the portfolio's `--line-strong` (`#b1bfb5`) is only 2.76:1 on `--bg`,
so form controls use the darker `--line-input` instead.

---


## Next steps

Stage 1 is built and verified: tokens, all primitives, the kitchen sink, and
the landing page in the revised look. What remains is the authenticated app —
`/app/capture` first (the brief's highest-risk route), then the routes in §6 —
plus `/security`, and a real Supabase project so those routes can be tested
against data instead of the kitchen sink's fabricated rows.
