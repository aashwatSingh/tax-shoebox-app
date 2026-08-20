# Tax Shoebox Web — Design Doc

Status: **awaiting approval — no components built yet.**

This covers the pivot from Expo/iOS to a Next.js web app: tokens, type, motion,
component inventory, route map, and what changes in the backend. Per the
brief, nothing gets built until this is approved.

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

The marketing site is **plain CSS custom properties in `:root`, not
Tailwind** (`app/globals.css`) — no `tailwindcss` in `package.json`. Per the
brief's instruction to use whatever's already there, I'm keeping that
pattern as the one source of truth rather than introducing Tailwind. It
already has a `[data-theme="dark"]` block, which I'm extending rather than
replacing.

The current tokens are the thing that most needs to change — `--paper:
#F5F1E8` is a warm parchment cream (L≈0.94, noticeably warm), exactly the
saturated-AI-default the brief calls out. Replacing the full palette below.

All seed values computed and verified in OKLCH (script + output in §9, not
eyeballed). Two of the brief's own seed values fail WCAG as literal
text-on-background pairs — noted and fixed inline, not silently changed.

```css
:root {
  /* Neutrals — true off-white, chroma tilted toward brand hue */
  --paper-0:   oklch(0.990 0.003  62);  /* #fdfbfa — app background */
  --paper-1:   oklch(0.972 0.004  62);  /* #f8f5f3 — raised surface */
  --paper-2:   oklch(0.945 0.005  62);  /* #efece9 — sunken / table header */
  --hairline:  oklch(0.885 0.006  62);  /* #dcd8d5 — 1px separators, decorative only */
  --ink-3:     oklch(0.560 0.010  62);  /* #79736f — labels & metadata ONLY, not placeholders */
  --ink-2:     oklch(0.430 0.012  62);  /* #554e49 — secondary text, placeholders */
  --ink-1:     oklch(0.220 0.012  62);  /* #1f1915 — body text */
  --ink-0:     oklch(0.140 0.014  62);  /* #0d0804 — headings */

  /* Brand — deep umber */
  --brand:     oklch(0.360 0.055  62);  /* #52361d */
  --brand-lo:  oklch(0.280 0.050  62);  /* #3a230c */
  --brand-hi:  oklch(0.470 0.052  62);  /* #70543c */

  /* Accent — ink cobalt */
  --accent:    oklch(0.500 0.150 258);  /* #2460b7 */
  --accent-hi: oklch(0.580 0.145 258);  /* #3f79ce */

  /* Semantic */
  --positive:      oklch(0.520 0.110 155); /* #267b4c */
  --warning:       oklch(0.700 0.130  75); /* #cd9130 — icon fills / bg tints ONLY */
  --warning-text:  oklch(0.520 0.140  60); /* #a15000 — corrected: --warning fails as text (2.65:1) */
  --negative:      oklch(0.520 0.170  28); /* #b6322b */

  /* Type, spacing, radii — see §3–4, §6 */
}

[data-theme="dark"] {
  --paper-0:  oklch(0.170 0.006  62);  /* #110f0d */
  --paper-1:  oklch(0.220 0.007  62);  /* #1d1a17 */
  --paper-2:  oklch(0.270 0.008  62);  /* #292623 */
  --hairline: oklch(0.320 0.008  62);
  --ink-3:    oklch(0.600 0.010  62);  /* #857f7a */
  --ink-2:    oklch(0.780 0.008  62);  /* #bbb6b2 */
  --ink-1:    oklch(0.920 0.006  62);  /* #e8e4e1 */
  --ink-0:    oklch(0.970 0.004  62);
  --accent:      oklch(0.680 0.145 258); /* #5d98f0, raised per brief §3 */
  --accent-hi:   oklch(0.740 0.140 258);
  --warning-text: oklch(0.680 0.140  65); /* re-verify — light-mode ratio doesn't carry over */
}
```

**Why umber/cobalt, not the obvious thing** — same reasoning the brief gives:
navy/gold/trust-blue is category reflex; navy-avoiding dark-mode-monospace
is the equally-saturated anti-reference. Umber (the kraft folder) and
cobalt (the pen on it) come from the product's own material world, and
nothing else in this category sits there. This also happens to be a real
justification for keeping *some* continuity with the existing app's
"paper/ink/stamp" naming convention — the hue family is related, but the
lightness/chroma values are corrected to pass the brief's off-white rule,
which the current `--paper` value does not.

**Marketing vs. app application of these same tokens:**
- Marketing (Committed): `--brand` and `--brand-lo` carry large surfaces —
  hero background, section dividers, footer. Big type in `--paper-0` or
  `--paper-1` sits on top of umber directly (verified §9, 11.0:1 and
  14.75:1 respectively).
- App (Restrained): `--paper-0`/`--paper-1`/`--paper-2` for surfaces,
  `--ink-0`–`--ink-3` for text, `--accent` appears only on the primary
  action, active nav, focus rings, and links — under 10% of any view, per
  the brief.

---

## 3. Typography

Replacing EB Garamond + IBM Plex Sans/Mono with **Inter Tight**, one family,
300–700, self-hosted variable font. SF Pro is off the table — no iOS app
means no license basis for it on a website, and the current site doesn't
use it anyway (it already uses Google-hosted EB Garamond + IBM Plex via
`@import url(fonts.googleapis.com/...)` — that `@import` line goes away,
replaced with a self-hosted `@font-face` for Inter Tight to avoid the
render-blocking external request it currently makes).

```css
--font-sans: 'Inter Tight', ui-sans-serif, system-ui, sans-serif;
--font-mono: ui-monospace, 'SF Mono', 'Cascadia Code', monospace; /* IDs, receipt metadata only */

/* Scale — clamp(min, preferred, max) */
Display   clamp(2.75rem, 6vw + 1rem, 5.5rem)    600  -0.03em  leading 0.95
H1        clamp(2.25rem, 4vw + 0.5rem, 3.5rem)  600  -0.025em leading 1.05
H2        clamp(1.75rem, 2vw + 0.75rem, 2.5rem) 600  -0.02em  leading 1.1
H3        clamp(1.25rem, 1vw + 0.75rem, 1.5rem) 600  -0.01em
Body-lg   1.125rem  400  leading 1.6
Body      1rem      400  leading 1.6
Small     0.875rem  450
Caption   0.8125rem 500  0.005em
```

`font-variant-numeric: tabular-nums` on every `Money`, date, and quantity —
this is the one rule in the whole brief I'd flag as most likely to get
missed ad hoc if it isn't baked into the `Money`/`Text` primitives
themselves (§6), so it's enforced there, not left to call sites to
remember.

`text-wrap: balance` on h1–h3, `text-wrap: pretty` on prose, 68ch measure
cap on body copy.

---

## 4. Motion

Curve: `cubic-bezier(0.16, 1, 0.3, 1)` everywhere, no exceptions. Durations
120/240/400ms per the brief's tiers.

**What has to change from the current site:** `ScrollReveal.tsx` currently
gates visibility entirely on an `IntersectionObserver` — content starts at
`opacity: 0` and only becomes visible once JS runs and the observer fires
(`app/globals.css` lines 304–314, `.reveal-wrapper { opacity: 0 } .is-visible
{ opacity: 1 }`). That's precisely the anti-pattern the brief calls out: it
won't fire in headless renderers or background tabs, so those sections ship
blank to anything that doesn't run the JS. Replacing with CSS
`animation-timeline: view()` scroll-driven animations where supported, with
content visible-by-default and a Motion (Framer Motion) fallback only for
browsers lacking scroll-timeline support — never a JS-gated default state.

No smooth-scroll library (none currently installed — good, staying that
way). Stagger within a group (e.g. the three "how it works" steps), not
uniformly across every section on the page.

App-route motion is confirmation, not decoration, per brief §5 — upload
thumbnails animate into their eventual row position, extraction fields
settle from skeleton to value in reading order with low-confidence fields
landing last in `--warning-text`, the deduction total counts up over 240ms
in tabular figures, row deletion collapses rather than fades-and-leaves-a-gap.

`prefers-reduced-motion: reduce` already has a global override in the
current `globals.css` (lines 359–364) — keeping that, extending it to cover
the new scroll-timeline animations too (`animation-timeline` needs an
explicit `animation: none` fallback under the media query since disabling
duration alone doesn't stop a timeline-driven animation).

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

Radii: 12–16px cards/panels, 8px inputs/buttons, pill only for tags.
Hairline *or* an ≤8px shadow, never both on one element. No side-stripe
borders (the current site doesn't use these, so nothing to fix there — just
confirming the new components won't introduce them). Semantic z-index scale.
Popover/portal for anything that can sit inside a scrollable container.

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

| Route | Notes |
|---|---|
| `/` | Full rewrite, not restyle — current copy is entirely pre-launch waitlist ("Closed Beta · Spring 2026," "Launching iOS first," "Android follows") which is now false. Real screen capture of the product, not an abstract mockup. |
| `/pricing` | Given billing is deferred, this is either omitted for now or states plainly that the product is free during this phase — your call, flagging rather than deciding. |
| `/security` | New page, doesn't exist today. Honest, specific: Supabase RLS, private storage bucket + signed URLs, what Mindee/Anthropic/Postmark each see (already precisely enumerated in this repo's own `SHIP_BLOCKERS.md` §3 privacy table from the iOS audit — reusable almost verbatim). |

**Existing marketing components, kept vs. replaced:**
- `Wordmark.tsx` — **keep the concept** (a drawn shoebox mark is a real
  asset, not a stock illustration), re-token: swap hardcoded `EB Garamond`
  and `#8B2E1F` for `var(--font-sans)` and `var(--brand)`.
- `ScrollReveal.tsx` — replace per §4.
- `ThemeToggle.tsx` — logic is fine (localStorage + `data-theme` attribute,
  matches the token structure above); swap the 🌙/☀️ emoji for a proper
  icon.
- `FAQ.tsx`, `WaitlistForm.tsx` — component mechanics are reusable
  (`.faq-body` grid-template-rows trick is a good expand/collapse
  pattern), content needs a full rewrite once `/sign-up` is real and this
  isn't a waitlist anymore.
- The tracked-uppercase `.label` eyebrow class, the numbered `Step`
  component's giant ghost "01"/"02"/"03" numerals, the three identical
  `Stat` cards, and the decorative `repeating-linear-gradient` stripe
  down the hero's edge (`page.tsx` lines 165–178) all directly match
  things the brief prohibits — dropped, not restyled.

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

Computed via a real OKLCH → linear-sRGB → WCAG relative-luminance script
(not eyeballed), full output below.

```
paper0       #fdfbfa   paper1     #f8f5f3   paper2   #efece9
hairline     #dcd8d5   ink3       #79736f   ink2     #554e49
ink1         #1f1915   ink0       #0d0804
brand        #52361d   brandLo    #3a230c   brandHi  #70543c
accent       #2460b7   accentHi   #3f79ce
positive     #267b4c   warning    #cd9130   warningText #a15000
negative     #b6322b

LIGHT MODE
ink1 body on paper0                 16.84:1  PASS (4.5:1)
ink1 body on paper1                 15.98:1  PASS (4.5:1)
ink0 heading on paper0              19.35:1  PASS (3:1)
ink2 secondary on paper0             7.90:1  PASS (4.5:1)
ink2 as placeholder on paper1        7.49:1  PASS (4.5:1)
ink3 label/metadata on paper0        4.53:1  PASS (3:1, label use only)
ink3 AS PLACEHOLDER on paper1        4.30:1  FAIL (4.5:1) — confirmed the
                                              brief's own warning: ink-3
                                              must never be a placeholder
                                              color. Using ink-2 instead.
white on brand                      11.01:1  PASS (4.5:1)
white on brandLo                    14.75:1  PASS (4.5:1)
accent on paper0 (link/focus)        5.92:1  PASS (3:1)
white text on accent (button)        6.10:1  PASS (4.5:1)
positive on paper0                   5.07:1  PASS (3:1)
warning on paper0 (AS TEXT)          2.65:1  FAIL (3:1) — the seed --warning
                                              value only works as an icon
                                              fill / background tint, never
                                              as text color. warningText
                                              (#a15000) is the corrected
                                              text variant: 5.57:1, PASS.
negative on paper0                   5.83:1  PASS (4.5:1)
hairline on paper0                   1.37:1  N/A — decorative separator,
                                              not an essential UI boundary,
                                              exempt under WCAG 1.4.11.

DARK MODE (independently re-verified, not assumed from light mode)
ink1Dark on paper0Dark               15.08:1  PASS (4.5:1)
ink2Dark on paper0Dark                9.54:1  PASS (4.5:1)
ink3Dark on paper0Dark                4.84:1  PASS (3:1, label use only)
ink1Dark on paper1Dark               13.66:1  PASS (4.5:1)
accentDark on paper0Dark (link)       6.59:1  PASS (3:1)
```

Two real fixes came out of this, both noted inline in §2's token block
rather than silently patched: **`--ink-3` must never be used as a
placeholder color** (only labels/metadata, exactly as the brief warned, now
confirmed with a number), and **`--warning` needs a separate, darker
`--warning-text` value for anything rendered as colored text** — the
brief's warning seed only survives contrast as an icon fill or background
tint, not as text.

---

## Next step

Waiting for approval before touching `src/design/` or any route.
