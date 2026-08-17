# Ship Blockers — Tax Shoebox iOS Submission Audit

**Scope note:** This audit is against `Downloads\tax-shoebox-final\tax-shoebox\` —
the real Expo/React Native + Next.js + Supabase project (7 migrations, 4
Edge Functions + a `_shared` folder, RevenueCat paywall). This is **not**
the same-named web app at `Downloads\tax-shoebox\` that was built earlier
in this session (a Vite/React SPA with no mobile app) — flagging this so
there's no confusion about which codebase the rest of this document
describes.

**Methodology:** every claim below was verified by actually running the
command, reading the actual file, or diffing actual bytes — not inferred
from the project's own README/CHANGELOG/SHIP_LIST, though those were
read first for context. Where I could not verify something with
certainty (one item, marked clearly), I say so instead of guessing.

---

## 0. TL;DR

- **Real blockers found: 4.** All are fixable in hours, not days — none
  require new features, just wiring/fixes.
- **The codebase is more complete than "untouched for 4 months" implies.**
  Zero TODO/FIXME/stub markers anywhere in hand-written source. The
  receipt → OCR → categorization → Schedule C → export pipeline is fully
  implemented, not scaffolded.
- **`normalizeVendor()` invariant: VERIFIED byte-identical**, via an
  actual diff (not eyeballing) between `app/src/lib/format.ts` and
  `supabase/functions/_shared/types.ts`, including whitespace/line-ending
  check via `cat -A`. See §6.
- **Cutting mileage tracking removes more than a feature** — it removes
  the app's *only* background-location permission (Apple's most heavily
  scrutinized permission), an entire category of GPS/address data from
  your privacy story, and one open placeholder value. See §7.

---

## 1. Build health

### `npx tsc --noEmit` — `/app`

**First run: 10 errors, all in `.expo/types/router.d.ts`.** This file is
Expo Router's auto-generated typed-routes cache. It is listed in
`.gitignore` (confirmed) and is regenerated automatically by `expo
start`/`expo prebuild` — it is not source code and was not committed. My
local copy was stale/malformed (likely from an interrupted prior
session). I deleted it (safe — it's a gitignored build artifact) and
re-ran the check to see the real state of your hand-written code:

**Real errors: 7, across 2 files, all in the push-notifications feature
added in the last session** (the one the CHANGELOG admits was never
actually typechecked):

```
src/hooks/useNotifications.ts(28,49): error TS2724: '.../expo-notifications/build/index'
  has no exported member named 'EventSubscription'. Did you mean 'Subscription'?

src/lib/notifications.ts(120,7): error TS2353: Object literal may only specify known
  properties, and 'type' does not exist in type 'Date | ChannelAwareTriggerInput | ...'
src/lib/notifications.ts(120,27): error TS2339: Property 'SchedulableTriggerInputTypes'
  does not exist on type 'typeof import(".../expo-notifications/build/index")'.
src/lib/notifications.ts(143,7): [same as 120,7]
src/lib/notifications.ts(143,27): [same as 120,27]
src/lib/notifications.ts(176,7): [same as 120,7]
src/lib/notifications.ts(176,27): [same as 120,27]
```

**BLOCKER.** Diagnosis: this code was written against a newer
`expo-notifications` API than the version actually pinned in
`package.json` (`~0.28.19`, matching SDK 51). `SchedulableTriggerInputTypes`
and `type:`-tagged triggers are a later API shape; `EventSubscription`
was renamed to `Subscription`. Confirmed independently by ESLint (see
below) flagging the identical lines — two tools agreeing, not a fluke.

**Two remediation paths, your call in Phase 2:**
- **(a) Fix the calls** to match the actually-installed `~0.28.19` API
  (older trigger shape, `Subscription` type). Small, contained fix.
- **(b) Cut push notifications from v1.** The *original* README explicitly
  scoped this as "a v1.1 thing" before the last session added it anyway.
  It's not on the OCR→export critical path. If you want the fastest safe
  ship, this is the second-easiest thing to cut after mileage.

### `npx tsc --noEmit` — `/marketing`

**0 errors.** Clean. Matches the CHANGELOG's claim (untouched since v0.3,
last typechecked clean then) — verified accurate.

### Linters

- **`/app` (`expo lint`):** first run ever (no config existed; it
  self-configured on invocation). **3 errors** — same
  `SchedulableTriggerInputTypes` issue as above, in `notifications.ts`
  (import/namespace rule). **19 warnings**, all cosmetic (unused
  imports/vars, one missing `useEffect` dep in `business-profile.tsx` and
  one in `receipt/[id].tsx`, `Array<T>` vs `T[]` style). None are
  BLOCKERs. Full list in the terminal output if you want it — not
  reproduced here since none affect shippability.
- **`/marketing` (`next lint`):** **has never been configured.** No
  `.eslintrc` exists; running it hits Next's first-run interactive setup
  prompt, which doesn't work non-interactively. LATER — run `npm run
  lint` yourself once locally and accept the "Strict" default; costs 30
  seconds, not urgent.

### Dependency install health

Both `/app` and `/marketing` **install cleanly** — `npm install` in both
completed with zero errors, no broken/missing packages, no peer-dependency
failures. Node v24.12.0 / npm 11.6.2 here; no engine-mismatch warnings.

**`npm audit` findings, with the important distinction the raw numbers
don't tell you:**

- **`/app`: 50 vulnerabilities (2 critical, 33 high, 13 moderate, 2 low).**
  I checked what's actually flagged: `shell-quote`, `tar`, `@babel/plugin-transform-modules-systemjs`,
  `@expo/cli`, `@expo/config-plugins`, `metro`, `@remix-run/*`, etc. —
  **every one of these is a transitive Expo CLI / Metro bundler / EAS
  prebuild-tooling dependency**, not a runtime package your compiled iOS
  binary ships. None of your actual `dependencies` (react-native-purchases,
  @supabase/supabase-js, the expo-* runtime modules) appear in the
  vulnerable list. **SHOULD-FIX, not BLOCKER** — run `npm audit fix`
  (non-breaking fixes only) as routine hygiene; do not `--force` before
  shipping, since that risks version-bumping Expo tooling in ways that
  could break EAS Build.
- **`/marketing`: 7 vulnerabilities (1 critical, 3 high, 3 moderate).**
  Different story here: **`next` itself is the critical one** — a real DoS
  / information-exposure issue in Next.js Server Actions / dev server
  origin verification — and Next.js **is** the runtime framework serving
  your live public marketing site, not a dev-only tool. The fix bumps
  14.2.13 → 16.3.1, a **major-version jump** (breaking-change risk, not a
  quick patch). **SHOULD-FIX**, not a blocker for *App Store* submission
  specifically (this doesn't touch the iOS binary), but it's a real
  production security issue on a public-facing site handling waitlist
  emails. Budget a real session for the Next 16 migration separately from
  the App Store push.

### Expo SDK 51 currency — honest answer, not a guess

You asked me to flag if EAS now requires a newer SDK to submit. Here's
what I could verify and what I couldn't:

- Checked current Expo documentation: the actively-documented SDK
  branches right now are **54, 55, 56**. This project is pinned to
  **SDK 51** (`~51.0.28`) — roughly 3+ major SDK releases behind.
- Expo's own docs state EAS Build/Submit maintains backward compatibility
  "for a much longer period" than Expo Go does (Expo Go only supports the
  latest SDK; EAS services don't cut off nearly as fast). So SDK 51 is
  **not necessarily broken today** — but I cannot give you a certain
  yes/no on whether `eas submit` will accept it *right now*, and I'm not
  going to assert one from memory on something this consequential and
  fast-moving.
- **What I recommend instead of guessing:** your own Day 2-3 runbook
  already plans to run a real build. Move `eas build --platform ios
  --profile preview` **earlier — Day 1, right after `npm install`** —
  specifically as an SDK-currency smoke test, before you invest further
  time. If EAS rejects the SDK version outright, you'll know in ~15
  minutes instead of at Week 2's TestFlight step.
- Separately: Apple periodically bumps its *own* minimum required Xcode/
  iOS SDK for submission, independent of Expo's policy. I could not find
  a confidently-dated current answer to "what does Apple require as of
  today" from documentation search — this is genuinely something to
  check against Apple's current developer documentation yourself, not
  take from me.

---

## 2. Env vars — crash vs. silent no-op, verified per call site

| Var | Where read | If absent |
|---|---|---|
| `EXPO_PUBLIC_SUPABASE_URL` / `EXPO_PUBLIC_SUPABASE_ANON_KEY` | `app/src/lib/supabase.ts:15-26` | **Throws immediately** at module load with a clear, actionable message ("Copy .env.example to .env.local and fill in..."). Correctly handled. |
| `EXPO_PUBLIC_REVENUECAT_API_KEY_IOS` | `app/src/lib/subscription.ts:33-35` | **Silent, and this is the one that matters most.** See below. |
| `EAS_PROJECT_ID` | `app.config.ts:84` | Only affects `eas build`/`eas submit` wiring; not a runtime risk. |
| `MINDEE_API_KEY` | `supabase/functions/process-receipt/index.ts:23,168` | Falls back to `''`, but `runMindee()` explicitly checks `if (!MINDEE_API_KEY) throw` — caught by the handler, which sets `ocr_status: 'failed'` with a visible error and returns HTTP 500. **Not silent** — surfaces in the UI via status badges. |
| `ANTHROPIC_API_KEY` | `supabase/functions/categorize-receipt/index.ts:21,214` | Same pattern — throws, caught, **gracefully falls back to "Other Expenses"** with confidence 0.1 and a `reasoning` string explaining Claude was unavailable. This is good, deliberate resilience design, not a bug. |
| `SUPABASE_URL` / `SUPABASE_SERVICE_ROLE_KEY` | All 4 Edge Functions, via `!` non-null assertion | **Crashes loudly and immediately** the moment the function is invoked (undefined passed where a string is required). Loud failure, not silent — acceptable. |
| `REVENUECAT_WEBHOOK_AUTH` / `POSTMARK_WEBHOOK_AUTH` | `revenuecat-webhook/index.ts:29,50`, `inbound-email/index.ts:33,65` | Falls back to `''`, but the check is `if (!WEBHOOK_AUTH || auth !== ...)` — **fails closed**. An unset secret means the webhook rejects *everyone* as Unauthorized. Broken-but-secure, not a vulnerability. Verified the auth-bypass concern does NOT apply here. |
| `NEXT_PUBLIC_SUPABASE_URL` / `NEXT_PUBLIC_SUPABASE_ANON_KEY` (marketing) | `marketing/app/actions.ts:9-10,41-47` | Checked, returns a clean user-facing error string. Not silent. |
| `RESEND_API_KEY` (marketing) | `marketing/app/actions.ts:11,81-102` | Missing → welcome email silently doesn't send, but the waitlist signup itself still succeeds and returns `ok: true`. Acceptable — it's a non-critical nicety, correctly isolated so its failure can't break the core signup flow. **Not in your own `SHIP_LIST.md` Day-1 account checklist** — you need a Resend account and this key isn't mentioned there. LATER-tier doc gap. |
| `WAITLIST_IP_SALT` (marketing) | `marketing/app/actions.ts:13,53-54` | **Defaults to a hardcoded string literal (`'tax-shoebox-default-salt'`) that is visible in source.** Used to salt a SHA-256 hash of visitor IPs for soft-dedup on the waitlist form. If left unset, anyone who reads the source (which will be true the moment this is a public repo) can trivially reverse whether a specific known IP joined the waitlist. Low stakes (marketing waitlist, not financial data) but a real, avoidable privacy weakness. **SHOULD-FIX**: set a real random value as an env var before the marketing site is public. |

### 🔴 BLOCKER: RevenueCat key silent-failure mode

`app/src/lib/subscription.ts:107-122` — when `EXPO_PUBLIC_REVENUECAT_API_KEY_IOS`
is unset, `getEntitlement()`'s fallback path (used whenever there's no row
in `subscriptions` yet) returns:

```ts
return { state: 'trialing', expiresAt: new Date(Date.now() + 7 * 86400_000) };
```

**Every single call**, not just the first. There's no persistence of "the
trial started N days ago" in this fallback branch — it's a fresh 7-day
window computed from `Date.now()` on every invocation. If this key is
missing on your **production** EAS build, every user gets an
infinitely-renewing free trial, forever, with zero errors, zero crashes,
and nothing visibly wrong from the user's side. The only symptom is: you
never make money. `console.info('[subscriptions] No RevenueCat API key
set; running in open-bar mode.')` fires, but nothing in production reads
device console logs.

This is intentional dev-convenience code (the comments say so plainly)
and it's a *reasonable* design for local development. The risk is purely
"did the human remember to set the EAS production secret." **Ranked as
BLOCKER because "does this app monetize at all" is about as blocking as
it gets for a paid app** — not because the code is wrong, but because
nothing will warn you if you forget. Fix in Phase 2: add a startup
assertion/warning specifically gated on `__DEV__ === false` so a
misconfigured production build fails loudly instead of silently giving
the product away.

---

## 3. App Store rejection risks

### Info.plist-equivalent usage strings (`app.config.ts`)

All four verified **specific**, not generic boilerplate — each explains
*why*, referencing the actual feature and tax-deduction purpose:

- `NSCameraUsageDescription`: "...uses your camera to capture receipts so
  you can deduct them at tax time." ✅
- `NSPhotoLibraryUsageDescription`: "...needs access to your photos so
  you can attach existing receipt images." ✅
- `NSLocationWhenInUseUsageDescription`: "...tracks miles you drive for
  work so you can deduct them at tax time." ✅
- `NSLocationAlwaysAndWhenInUseUsageDescription`: "...tracks miles in the
  background so trips log automatically without you having to open the
  app." ✅ — but see §7: this is the app's **only** reason to request
  background location at all, and Apple scrutinizes "Always" location
  extremely heavily (Guideline 5.1.1). If mileage ships in v1, expect the
  reviewer to specifically test whether the feature justifies it.

**No issue here regardless of the mileage decision** — the strings
themselves are well-written either way.

### 🔴 BLOCKER: Paywall auto-renewal disclosure is below the purchase button

`app/app/(app)/paywall.tsx` — checked against Guideline 3.1.2 point by
point:

| Requirement | Status |
|---|---|
| Price displayed | ✅ `p.priceString` shown per product (line ~291) |
| Billing period displayed | ✅ `p.periodLabel` ("per month"/"per year") |
| Restore Purchases button | ✅ present and wired (line 309-317) |
| Terms + Privacy links | ✅ both present, real URLs (line 319-335) |
| Auto-renewal terms displayed | ⚠️ **present but mis-positioned** |

The full legal text ("Subscription auto-renews unless cancelled at least
24 hours before the end of the current period...") is real and correct —
but it's the **last element in the ScrollView, below the "Start free
trial" button** (lines 338-350, vs. the button at line 299-306). Your own
`SHIP_LIST.md` (written before this session, presumably by whoever
scoped the project) explicitly calls this out as a known rejection
pattern: *"Guideline 3.1.2 — Subscription terms not displayed. Add the
auto-renew text to the paywall above the purchase button, not in a
separate 'Terms' link."* **This was never actually fixed in the code.**
One-line move in Phase 2: relocate that `<Text>` block to sit between the
feature list and the purchase button.

(Note: "Free for 7 days. Cancel anytime in Settings → Apple ID." *does*
appear above the button, in the hero section — so the trial length isn't
completely hidden. It's specifically the full auto-renewal legal
paragraph that's out of position.)

### 🔴 BLOCKER: No in-app account deletion — only "email support"

Searched the entire app for any account-deletion code path. The **only**
hit anywhere is `app/app/(app)/help.tsx:52-53`, a FAQ entry:

> "How do I delete my account?" → "Email support@taxshoebox.com from
> your registered address. We'll permanently delete your account and all
> data within 7 days."

There is no button, no screen, no Supabase RPC, nothing. Apple's
Guideline 5.1.1(v) has required an *in-app* deletion path (not an email
pointer) since June 2022, and this is one of the most consistently and
mechanically enforced rejection reasons — reviewers specifically look
for it. This is not a gray area. Needs: a real "Delete Account" button
(likely in the Profile/Account screen) that calls a new Supabase RPC to
cascade-delete the user's row (which, per the schema's `on delete
cascade` foreign keys, will already correctly cascade to receipts,
income, mileage, subscriptions, etc. — the *database* side is already
built correctly, it's only the *UI + trigger RPC* that's missing).

### Privacy nutrition label — data categories, enumerated from actual code

Built from the real schema (`0001_initial_schema.sql` +
`0007_push_and_business_profile.sql`) and the actual third-party calls
found in the Edge Functions — so you can fill Apple's form honestly
rather than guessing:

| Category | Specifics | Linked to identity? |
|---|---|---|
| **Financial info** | Receipt vendor, amount, tax, date, category; income entries (1099-NEC/K, invoice, cash, amount, source name); subscription/billing status | Yes (user_id) |
| **Photos** | Receipt images (`receipts` storage bucket) | Yes |
| **Precise location** | GPS start/end lat+lng and addresses per mileage trip — **only if mileage ships** | Yes |
| **Contact info** | Email (via Supabase Auth), display name | Yes |
| **User content** | Notes fields on receipts/income; OCR raw JSON blobs (`ocr_raw` — Mindee's full prediction, which can incidentally contain any text visible on the receipt) | Yes |
| **Other business data** | Home office sq ft, filer status, business type, vehicle year/make/model | Yes |
| **Identifiers** | Expo push token (`profiles.push_token`, added in the last session) | Yes |
| **Usage/diagnostics** | None found collected beyond the above — no analytics SDK present in `package.json` | — |

**Third parties data is actually shared with** (for the "third-party
data collection" section of the form): **Mindee** (full receipt image),
**Anthropic** (vendor name + amount only, not the image — confirmed by
reading the actual prompt construction in `categorize-receipt/index.ts`),
**RevenueCat** (purchase/subscription events), **Postmark** (inbound
email content, only for users who opt into email forwarding), **Resend**
(marketing site only — email address for the waitlist welcome email).

Cutting mileage removes the entire "Precise location" row and its GPS
coordinates/addresses — the single most sensitive category in this table.

---

## 4. Receipt → OCR → categorization → Schedule C export: traced end to end

**Finding: fully implemented. No stubs, no TODOs, no unimplemented
branches found anywhere in this path.** I searched explicitly
(`TODO|FIXME|STUB|NotImplemented|placeholder`) across `scheduleC.ts`,
`export.ts`, and `export.tsx`, and separately across the entire
hand-written source tree — zero matches anywhere in the codebase, not
just this path.

Trace, with what I actually verified at each step:

1. **Capture** (`capture.tsx`) → uploads image to the `receipts` storage
   bucket, inserts a `receipts` row with `ocr_status: 'pending'`.
2. **`process-receipt` Edge Function** — downloads the image, POSTs to
   Mindee's Expense Receipts v5 endpoint, parses vendor/total/tax/date/
   line items, writes them back **only for fields the user hasn't
   already edited** (deliberate, sensible "don't clobber user edits"
   design — verified in the update-guard logic at lines 104-119).
   Persists line items. Fires `categorize-receipt` **without awaiting**
   it (explicit, documented fire-and-forget — the client gets OCR results
   fast; category arrives a moment later via Realtime).
3. **`categorize-receipt` Edge Function** — cascading lookup: user's own
   correction history → global vendor cache → Claude Haiku 4.5 → "Other
   Expenses" fallback. Verified all four branches are real, not stubbed.
   High-confidence Claude results (≥0.7) get written back to the global
   cache so future users benefit — a genuinely well-designed cost/latency
   optimization, not just an idea in the README.
4. **`scheduleC.ts`** — `computeScheduleC()` groups business receipts
   (`is_business` filter applied — personal expenses correctly excluded)
   by Schedule C line, applies the 50%-meals rule (§274(n)) via a lookup
   table, converts mileage to a dollar deduction via the IRS standard
   rate, nets against income. Real, correct-looking tax logic — not
   hand-waved.
5. **`export.ts`** — `buildReceiptsCSV()` (proper RFC-4180-style quoting
   via `escapeCsv()`) and `buildScheduleCHTML()` → rendered to PDF via
   `expo-print`, shared via the iOS share sheet. Both fully implemented.

**The one open item found: `STANDARD_MILEAGE_RATE_CENTS_PER_MILE[2026] =
70` is a guessed placeholder** (`scheduleC.ts:25`, explicitly commented
"confirm when IRS publishes the 2026 rate"). Given the current date, the
real IRS-published rate for 2026 is likely known by now and should be
checked. **This becomes entirely moot if mileage is cut** — the constant
is never read for anyone with zero mileage data.

---

## 5. Requires YOUR action outside the codebase (your critical path)

Nothing here is something I can do for you — flagging clearly per your
ask, since this is what actually gates your timeline:

1. **Apple Developer Program enrollment** ($99/yr, 1-2 day approval) —
   start this literally first; everything else can proceed in parallel.
2. **Run a real `eas build --platform ios --profile preview` as your very
   first technical step**, before anything else in this list — per §1,
   this is the only ground-truth way to know whether SDK 51 is currently
   accepted by EAS Submit. Do this before investing further time.
3. **Supabase project** — create it, `supabase link`, `supabase db push`
   (pushes all 7 migrations), then enable Realtime for `receipts`,
   `receipt_line_items`, `income_entries`, `mileage_trips` (skip if
   cutting mileage), `subscriptions`.
4. **Set Edge Function secrets**: `MINDEE_API_KEY`, `ANTHROPIC_API_KEY`,
   `REVENUECAT_WEBHOOK_AUTH`, `POSTMARK_WEBHOOK_AUTH` (generate the last
   two yourself, e.g. `openssl rand -hex 32`).
5. **Deploy the 4 Edge Functions**: `process-receipt`, `categorize-receipt`,
   `revenuecat-webhook`, `inbound-email` (skip if cutting email
   forwarding along with mileage — see §7 for what that would also save).
6. **Mindee account** (free tier, 250 receipts/mo) and **Anthropic API
   key** (~$5/mo budget) — both required for the core capture loop to
   work at all.
7. **RevenueCat account + products configured in App Store Connect**
   ($12.99/mo, $89/yr per your existing pricing decision) — and critically,
   per §2's BLOCKER, **set `EXPO_PUBLIC_REVENUECAT_API_KEY_IOS` in your
   EAS production build profile**, not just locally.
8. **A domain + Postmark account** — only needed if keeping email
   forwarding. MX records for `inbound.<domain>` per Postmark's docs, plus
   the `app.inbound_email_domain` Postgres setting.
9. **Resend account** (`RESEND_API_KEY`) — for the marketing site's
   waitlist welcome email. **Not currently in your own `SHIP_LIST.md`
   Day-1 checklist** — add it.
10. **Real privacy policy + terms pages, live at real URLs**, before
    submitting — `taxshoebox.com/privacy` and `/terms` are already linked
    from the paywall (§3), so the marketing site needs those routes built
    and deployed with real text, not placeholders. Use §3's data
    enumeration table as your source of truth for what the privacy
    policy needs to actually say.
11. **A demo account for Apple's reviewer**, seeded with 2-3 sample
    receipts and 1 income entry, with no paywall blocking access to core
    screens — per your own `SHIP_LIST.md`, this is correct guidance,
    just flagging it's still outstanding.
12. **The Apple Xcode/iOS-SDK minimum-for-submission question** (end of
    §1) — I could not verify current specifics; check Apple's current
    developer documentation directly.

---

## 6. `normalizeVendor()` invariant — verified

```
diff app/src/lib/format.ts::normalizeVendor supabase/functions/_shared/types.ts::normalizeVendor
→ (empty diff)
```

Extracted both function bodies and diffed them byte-for-byte, including
a `cat -A` pass specifically to catch invisible whitespace/line-ending
differences that eyeballing would miss. **Confirmed identical.** The
categorization cache invariant holds as of this audit. If either file
changes in Phase 2 (it shouldn't need to), re-run this diff before
considering the fix done.

---

## 7. What cutting mileage tracking actually costs (and saves)

You asked me to assess this precisely rather than just assume it's
cleaner. Here's the real accounting:

**What you lose:**
- The Mileage tab, trip detail screen, swipe-to-classify UI, and
  `mileageDetector.ts`'s background trip-detection state machine (all
  fully built — this is real, working code, not a stub).
- Line 9 ("Car and truck expenses") auto-calculation via standard
  mileage rate — Schedule C exports would simply show $0 there unless
  the user has actual-expense receipts categorized to that line.
- One paywall feature bullet ("Mileage tracking") — already marked
  "(Coming in v0.2...)" in a code comment (`paywall.tsx:41-42`), so the
  paywall copy doesn't even need to change; it already promises this as
  a *future* feature, not a current one.

**What disabling it actually saves — concretely, not just vibes:**
- **Removes `NSLocationAlwaysAndWhenInUseUsageDescription` and
  `UIBackgroundModes: ['location', 'fetch']` from `app.config.ts`
  entirely** — the app would only need "when in use" location, if any
  location permission at all. This is a real, measurable reduction in
  App Store review scrutiny; background location is one of Apple's most
  commonly-cited reasons for extended review/rejection.
- **Removes the entire "Precise Location" row from your privacy nutrition
  label** (§3) — one fewer sensitive data category to justify, one fewer
  thing that can be misconfigured or misdescribed.
- **Removes the untested-thresholds risk entirely.** Your own README says
  plainly: *"the detection thresholds are reasonable starting points but
  need tuning with real driving data"* — this was **never validated**
  (explicitly called out as the top item in "What's NOT done"). Shipping
  an unvalidated background-location feature that silently misfires
  (misses trips, or drains battery, or logs bus rides as driving) is a
  real app-store-review and App-Store-review risk in its own right, on
  top of a bad first-user-experience risk.
- **Makes the 2026 mileage-rate placeholder (§4) moot** — nothing to
  confirm if no one has mileage data.
- **Removes `expo-location` and `expo-task-manager` from the runtime
  dependency list** — both currently in `package.json`, both would
  become dead weight.

**How to cut it cleanly (for Phase 2, not doing this now — Phase 1 is
audit-only):** the mileage tab route, `mileageDetector.ts`,
`locationTracking.ts`, `mileage.ts`, `useMileage.ts`, the trip detail
screen, and the `mileage_trips` table's *usage* (not necessarily the
table itself — leaving an unused table is harmless) would need to be
either removed or feature-flagged off. Given the state-machine code is
real and tested-in-principle, my recommendation when we get to Phase 2 is
**flag it off (a single boolean gate hiding the tab + never registering
the background task) rather than deleting the code** — cheaper, safer,
fully reversible for a v1.1 revisit, and avoids touching working code
under time pressure.

---

## Summary table

| # | Item | Severity | Fix effort |
|---|---|---|---|
| 1 | Push-notification TS/lint errors (API version mismatch) | 🔴 BLOCKER | Small — fix calls, or cut the feature |
| 2 | RevenueCat key silent-failure → free-forever if misconfigured | 🔴 BLOCKER | Small — add a prod-only startup assertion |
| 3 | Paywall auto-renewal text below the purchase button | 🔴 BLOCKER | Trivial — move one text block |
| 4 | No in-app account deletion (email-only) | 🔴 BLOCKER | Medium — new RPC + UI button (schema cascade already correct) |
| 5 | Expo SDK 51 currency vs. current EAS policy | ⚠️ VERIFY | Zero — run a real build, it's the ground truth |
| 6 | `/app` npm audit (50 vulns, build-tooling only) | 🟡 SHOULD-FIX | `npm audit fix` (non-breaking) |
| 7 | `/marketing` npm audit — critical `next` DoS, real runtime risk | 🟡 SHOULD-FIX | Medium — major-version migration, separate session |
| 8 | Marketing site linter never configured | 🟢 LATER | Trivial |
| 9 | Hardcoded fallback IP-hash salt, source-visible | 🟢 LATER (SHOULD-FIX before public repo) | Trivial — set an env var |
| 10 | Resend account missing from your own Day-1 checklist | 🟢 LATER | Doc fix |
| 11 | 2026 IRS mileage rate is a guess | 🟢 LATER (moot if mileage cut) | Trivial |
| 12 | Empty `src/screens`/`src/navigation` leftover dirs | 🟢 LATER | Trivial cleanup |

**My honest read:** this is closer to done than "hasn't been touched in
4 months" suggests. Four real blockers, all narrow and well-understood,
none requiring a product rethink. The mileage cut is a good call — it
removes real risk, not just scope. Waiting on your read of this before
touching any code, per Phase 1's instructions.
