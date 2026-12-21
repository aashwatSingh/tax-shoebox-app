# Tax Shoebox Web — Status

> **2026-12-21:** the web app (`marketing/`) moved to the Obsidian design system:
> tokens, primitives, landing page and every `/app` screen, in both themes. See
> the revision note at the top of `docs/DESIGN.md`. The notes below predate the
> `/app` demo screens and describe the September look.

**Phase: Stage 1 done (tokens, 28 primitives, kitchen sink, landing page), restyled
to the portfolio aesthetic on 2026-09-28. The authenticated app routes are not
built.** Working in an isolated worktree, branch `worktree-web-pivot`, not on
`master`.

## Done
- `docs/DESIGN.md` approved, then **revised 2026-09-28**: the visual language
  moved from umber/cobalt + Inter Tight to the user's portfolio look (cool
  off-white, near-black green ink, lime panels, Geist, forest-green dark mode).
  §2–§4, the marketing part of §6, and §9 describe the current system.
- All tokens live in `marketing/app/globals.css` under the portfolio's own
  vocabulary (`--bg`, `--surface`, `--text`, `--line`, `--accent`, `--wash`…),
  light + dark, each pair contrast-checked (table in DESIGN.md §9). The legacy
  warm-paper token block is gone.
- Geist + Geist Mono via the `geist` package (Next 14.2.13's `next/font/google`
  has no Geist).
- 27 hand-built primitives in `marketing/src/design/` restyled: flat 1px
  surfaces, 4/6/8px radii, ink-filled primary button that turns green on hover,
  lime `--wash` for panels. New: `FeaturePanel`, `ThemeToggle`.
- Landing page `/` rewritten in the portfolio's layout: split-line hero
  ("Receipts, sorted."), four lime panels (Drop / Paste / Snap / Forward), a
  sample ledger built as a real `<table>` from the primitives, a forest-green
  waitlist block, native-`<details>` FAQ. Old waitlist-era copy (iOS-first,
  "Closed Beta Spring 2026", unsourced stats) is gone.
- Theme: follows the system with no saved choice; the header toggle saves an
  explicit choice and an inline script applies it before paint.
- Verified, not just typechecked: real headless-Chrome renders at 1440px in
  light and dark, real 375px emulation for mobile, DOM overflow measurement,
  and a production `next build` (all 3 routes static, exit 0). `tsc` clean.
- Bugs the verification caught this round (all fixed): theme toggle showed both
  icons in light mode (CSS source order); category tags lost the space before
  "· Line"; mobile horizontal overflow at 375px (grid track sized to the ledger
  table's min-content); unequal panel heights; a table column that shifted for
  rows marked "personal"; overlays would have used a *light* scrim in dark mode.

## In flight
- Nothing mid-edit.

## Known gaps / caveats
- The waitlist form works, but with no Supabase env it shows the existing
  developer-facing message ("Server is not configured. Set NEXT_PUBLIC_SUPABASE_URL…")
  from `app/actions.ts`. Wording lives in that file, not the UI; worth
  softening before a public launch.
- `next lint` was never configured for `marketing/` (interactive first-run
  prompt) — unchanged, pre-existing.
- Next.js 14.2.13 carries a published security advisory; a major upgrade is a
  separate piece of work.
- Not built: `/pricing` (billing deferred), `/security`, the whole `/app/*`
  tree, PWA manifest/offline shell.
- The Expo/iOS app in `app/` was **not** restyled — it is shelved.

## Next three actions
1. `/app/capture` — the highest-risk route per the brief. `Dropzone`,
   `ReceiptThumb` and the forwarding-address display already exist as
   primitives; this is composition plus upload-queue state.
2. Stand up a real Supabase project (or fixtures) so the authenticated routes
   can be verified against data. No `.env.local` exists in `marketing/`.
3. `/security` page, then the expense list, review, and summary routes.
