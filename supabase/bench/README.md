# How many receipts need Claude?

Every receipt could go to Claude. This measures how many do, using **real card purchases**
published by the District of Columbia ([source](https://maps2.dcgis.dc.gov/dcgis/rest/services/DCGIS_DATA/Public_Service_WebMercator/MapServer/50)):
raw merchant names as they appear on statements, like `AMAZON.COM*P71Q43B63 A`.

## Result

58,167 purchases from January 2025 to November 2026, replayed in date order through the real
`categorize-receipt` handler, starting with an empty cache:

| If Claude is unsure about | Receipts that skip Claude, old vendor rule | Current rule |
| --- | --- | --- |
| no vendors | 85.2% | **87.8%** |
| 10% of vendors | 79.4% | 79.9% |
| 20% of vendors | 73.0% | 73.1% |
| 30% of vendors | 64.0% | 63.4% |

The cache also got smaller: 8,633 entries under the old rule, 7,085 now (18% fewer), with no
increase in vendors whose receipts fall in mixed merchant categories (3.0% before and after).

An unsure answer (confidence under 0.7) isn't shared, so that vendor is asked about again on
every receipt. How often Claude is unsure decides the real number, and `live.ts` measures it.
**It hasn't been run yet**, so there is no cost or accuracy result here.

The old rule gave Amazon 2,250 cache keys in the practice data, one per order code. The current
one was written using purchases from 2023 and 2024 only, committed (`6b62289`), and then run once
on the later period.

**Limits.** These are a city government's purchases, not a freelancer's. All of them share one
cache, as all users would, and users' own corrections aren't simulated.

## Run it

Node 22.18 or newer, from the `supabase` folder. Nothing to install.

```bash
node bench/download.mjs
node bench/replay.ts test
node bench/live.ts --dry-run
```

For the real measurement, put `ANTHROPIC_API_KEY=...` in `bench/.env` (Git ignores it):

```bash
node --env-file=bench/.env bench/live.ts
```

It asks two Claude models about 300 vendors. It should cost well under a dollar, and it stops
itself if spending passes $1.
