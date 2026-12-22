// Downloads the benchmark's receipts: real card purchases published by the
// District of Columbia (Office of Contracting and Procurement).
//   node bench/download.mjs            both periods, into bench/data/ (not in git)
import { mkdirSync, writeFileSync } from 'node:fs';

const LAYER =
  'https://maps2.dcgis.dc.gov/dcgis/rest/services/DCGIS_DATA/Public_Service_WebMercator/MapServer/50/query';
const PAGE = 1000; // the server's limit
const PARALLEL = 4;

/** `tune` was studied while writing normalizeVendor. `test` was not opened until it was frozen. */
const PERIODS = {
  tune: ['2023-01-01', '2025-01-01'],
  test: ['2025-01-01', '2026-12-01'],
};

async function query(params) {
  const url = `${LAYER}?${new URLSearchParams({ f: 'json', ...params })}`;
  for (let attempt = 1; ; attempt++) {
    try {
      const body = await (await fetch(url, { signal: AbortSignal.timeout(30_000) })).json();
      if (body.error) throw new Error(body.error.message);
      return body;
    } catch (error) {
      if (attempt === 4) throw error;
      await new Promise((resolve) => setTimeout(resolve, attempt * 1_000));
    }
  }
}

async function download(name) {
  const [from, to] = PERIODS[name];
  const where = `TRANSACTION_DATE >= DATE '${from}' AND TRANSACTION_DATE < DATE '${to}' AND TRANSACTION_AMOUNT > 0`;
  const { count } = await query({ where, returnCountOnly: 'true' });

  const offsets = Array.from({ length: Math.ceil(count / PAGE) }, (_, i) => i * PAGE);
  const rows = [];
  const worker = async () => {
    for (let offset = offsets.shift(); offset !== undefined; offset = offsets.shift()) {
      const { features } = await query({
        where,
        outFields: 'OBJECTID,TRANSACTION_DATE,VENDOR_NAME,TRANSACTION_AMOUNT,MCC_DESCRIPTION',
        orderByFields: 'OBJECTID',
        resultOffset: String(offset),
        resultRecordCount: String(PAGE),
      });
      rows.push(...features.map((f) => f.attributes));
    }
  };
  await Promise.all(Array.from({ length: PARALLEL }, worker));

  const unique = new Set(rows.map((r) => r.OBJECTID)).size;
  if (rows.length !== count || unique !== count) throw new Error(`${name}: expected ${count} rows, got ${unique}`);
  rows.sort((a, b) => a.TRANSACTION_DATE - b.TRANSACTION_DATE || a.OBJECTID - b.OBJECTID);
  const lines = rows.map((r) =>
    JSON.stringify([
      new Date(r.TRANSACTION_DATE).toISOString().slice(0, 10),
      r.VENDOR_NAME ?? '',
      Math.round(r.TRANSACTION_AMOUNT * 100),
      r.MCC_DESCRIPTION ?? '',
    ]),
  );
  mkdirSync(new URL('data/', import.meta.url), { recursive: true });
  writeFileSync(new URL(`data/${name}.jsonl`, import.meta.url), lines.join('\n') + '\n');
  console.log(`${name}: ${count} purchases, ${from} up to ${to}`);
}

const names = process.argv.slice(2);
for (const name of names.length ? names : Object.keys(PERIODS)) await download(name);
