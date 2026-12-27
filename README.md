# Tax Shoebox

Receipts for people who file a Schedule C. A photo, PDF or forwarded email
becomes a receipt that is read, put on the right tax line and kept for January.

**[Try the demo](https://aashwatsingh.github.io/tax-shoebox/)**. It is the real
front end with sample data, running entirely in your browser. OCR, Claude and
accounts aren't connected to it.

![The Tax Shoebox overview: $9,978.46 of sample expenses for the year, five receipts waiting for review, and totals by tax line](.github/images/screenshot.jpg)

| Folder | What it is |
| --- | --- |
| [`supabase/`](supabase) | The backend: Postgres schema and four Edge Functions (TypeScript, Deno) |
| [`marketing/`](marketing) | The website and web app (Next.js, React) |
| [`app/`](app) | An earlier iPhone app on the same backend (Expo, React Native), including mileage tracking |

## How a receipt is handled

```
photo or PDF ──► process-receipt ──► Mindee OCR ──┐
                                                  ├──► categorize-receipt ──► Schedule C line
forwarded email ──► inbound-email ──► text rules ─┘
```

`categorize-receipt` asks the cheapest source first and stops at the first answer:

1. **This user's own correction** for the vendor, if there is one.
2. **The shared vendor cache**, filled by earlier answers for any user.
3. **Claude Haiku**, for a vendor nobody has seen. A confident answer goes into the
   shared cache, so the next user's receipt needs no AI call. If the user's own text could
   have steered the answer, it stays private to them.

On 58,167 real card purchases, up to 87.8% never needed Claude. [How that was measured, and
what isn't known yet](supabase/bench/README.md).

`revenuecat-webhook` keeps subscriptions in step with the App Store.

### Decisions worth knowing

- **No data beats wrong data.** The email reader takes only an amount next to a label it
  knows, and never the subtotal, a tax rate or a refund. If two totals disagree or it isn't sure, the receipt is marked for the user to
  finish. A failed Claude call leaves the category empty so it can be tried again.
- **Webhooks are retried, so handling them twice is safe.** One email makes one receipt
  (a unique index on the message id). An old billing event can't undo a newer one.
- **Paid calls are capped** per user per day, by one atomic SQL statement. If the counter
  can't be read, the paid call isn't made. Tapping twice counts once.
- **No scan stays stuck.** If a scan is refused, fails or dies halfway, the app offers a retry.
- **Privacy is enforced in the database.** Row-level security is on for every table. A
  user's private categories never enter the shared cache.
- **A tax year is a calendar year where you live.** A receipt from 8pm on December 31 in
  Dallas is already January 1 in UTC. Dates are kept as written.
- **Money is whole cents, in US dollars.** A receipt in another currency stays out of the
  totals until the user enters its dollar amount. Mileage uses the IRS rate for the day of the trip, because
  the rate changed in the middle of 2026.

## Tests

Node 22 or newer. No accounts, keys or Docker are needed; GitHub Actions runs all of
this on every push.

| Command | What it checks |
| --- | --- |
| `cd supabase && npm ci && npm test` | The real function code against a fake Supabase, Mindee and Claude: retries, timeouts, bad model output, limits, access. Then the migrations on a real Postgres ([PGlite](https://pglite.dev)), including that one user can't reach another's rows in any table |
| `cd marketing && npm ci && npm test` | Tax totals, CSV export (including formula injection), waitlist |
| `npm run build:pages && npm run test:e2e` | The demo in a real browser, desktop and phone |
| `cd app && npm ci && npm test` | Schedule C math, other currencies, CSV export, stuck scans, mileage rates, trip detection |

## Status

- The demo above is live. The backend is built and tested, but has no public deployment.
- The email rules are tested on made-up emails in each sender's format, not yet on a
  large set of real ones.
- Trip detection is tested on simulated drives; its thresholds need real ones.

To run your own copy, see [docs/SETUP.md](docs/SETUP.md).

Built with [Claude Code](https://claude.com/claude-code). Not tax advice.
