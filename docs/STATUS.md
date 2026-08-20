# Tax Shoebox Web — Status

**Phase: Stage 1 (tokens + primitives + kitchen sink) built and verified.
No real routes built yet.** Working in an isolated worktree/branch
(`worktree-web-pivot`), not on `master`.

## Done
- `docs/DESIGN.md` written and approved.
- Design tokens rewritten in `marketing/app/globals.css` — OKLCH neutrals/
  brand/accent/semantic colors, motion/z-index scale, radii. The old
  warm-paper tokens are kept alive under a clearly-marked LEGACY block so
  the not-yet-rewritten `app/page.tsx` doesn't break; that block gets
  deleted in the same commit that rewrites the marketing page.
- Inter Tight wired up via `next/font/google` in `app/layout.tsx` (real
  self-hosting via Next's font pipeline, not a render-blocking Google
  Fonts `@import` like the old site had).
- All 26 primitives from `DESIGN.md` §5 built in `marketing/src/design/`:
  foundations (Text, Money, Surface, Separator, Stack/Inline, Skeleton),
  controls (Button, Field, Select, Toggle, SegmentedControl, Dialog,
  Sheet, Menu, Toast, CommandPalette), domain (Dropzone, ReceiptThumb,
  ExpenseRow, ExpenseTable, CategoryPill, ConfidenceIndicator,
  DeductionTotal, EmptyState, FilterBar).
- `ExpenseTable` is a real hand-rolled virtualizer (no new dependency) —
  verified at 5,000 rows: only the visible slice mounts, binary-search
  positioning, a separately-tracked pinned month header that correctly
  updates (including its subtotal) across month boundaries.
- Dev-only `/kitchen-sink` route exercises every component/state.
  Screenshot-verified in the browser, not just typechecked: light mode,
  dark mode, mobile viewport (375px — confirmed "Take a photo" is the
  primary CTA there, matching brief §1), Dialog focus-trap + Escape +
  focus-return, Menu positioning + destructive styling, Toast with Undo
  action, CommandPalette's global ⌘K/Ctrl+K trigger, and the
  ExpenseTable virtualization at real scale.
- Two real bugs found via that verification (not just tsc, which stayed
  green through both):
  1. `Toast.tsx` had a classic SSR-portal hydration mismatch — it gated
     `createPortal` on `typeof document !== 'undefined'` checked
     synchronously during render, which differs between server and the
     client's first render. Fixed with a `mounted` flag set in
     `useEffect`.
  2. The kitchen-sink theme toggle set `data-theme` on an inner wrapper
     div; the CSS targets `:root[data-theme]` (i.e. `<html>`), so the
     toggle was a silent no-op and the page was actually being driven by
     the browser's `prefers-color-scheme` the whole time. Fixed by
     setting the attribute on `document.documentElement`.
- `tsc --noEmit` clean throughout. `next lint` still hits the same
  pre-existing interactive first-run prompt noted in this repo's
  `SHIP_BLOCKERS.md` (never configured for the marketing project) — not
  something this pass introduced, not fixed here.

## In flight
- Nothing mid-edit. Stage 1 is in a clean, verified, committed state.

## Blocked on you
- Same three open calls as before, still unresolved: billing scope for
  `/pricing`, whether vehicle/mileage deduction is in scope at all, and
  `/pricing`'s timing. Proceeding on DESIGN.md's stated defaults
  (billing deferred, mileage out of scope) unless told otherwise.

## Next three actions
1. `/app/capture` — the highest-risk route per the brief's own framing
   (§1: "if capture is awkward, nothing else matters"). Dropzone,
   ReceiptThumb, and the forwarding-address display already exist as
   primitives; this is mostly composition + upload-queue state.
2. Rewrite `marketing/app/page.tsx` (full rewrite per `DESIGN.md` §6, not
   a restyle — current copy is entirely pre-launch waitlist content that's
   now false). Delete the LEGACY token block in the same commit.
3. Stand up a real Supabase project (or seed fixture data) so the
   authenticated routes can be verified against real data instead of the
   kitchen sink's fabricated rows — no `.env.local` exists in either
   `app/` or `marketing/` in this environment right now.
