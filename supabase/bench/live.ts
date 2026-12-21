// What does Claude cost here, how often is it unsure, and is it right? Sends a
// sample of real vendors from the test period to the real API, through the real
// categorize-receipt handler.
//
//   node bench/live.ts --dry-run                      no key, no cost, made-up answers
//   node --env-file=bench/.env bench/live.ts          needs ANTHROPIC_API_KEY=... in bench/.env
//
// The sample is the 150 vendors with the most receipts, plus 150 picked at
// random from the rest and scaled up to stand for them.
import { readFileSync, writeFileSync } from 'node:fs';
import { createCategorizeReceiptHandler } from '../functions/categorize-receipt/handler.ts';
import { normalizeVendor } from '../functions/_shared/types.ts';
import { FakeSupabase, post, SERVICE_KEY } from '../functions/_tests/fakeSupabase.ts';
import { readPurchases, roll } from './replay.ts';

/** Dollars per million tokens. `request` is merged into the handler's own request. */
const MODELS = [
  { name: 'claude-haiku-4-5 (in use)', input: 1, output: 5, request: {} },
  {
    name: 'claude-haiku-5-5',
    input: 0.1,
    output: 0.5,
    request: { model: 'claude-haiku-5-5', thinking: { type: 'disabled' } },
  },
];
const TOP = 150;
const RANDOM = 150;
const PARALLEL = 4;
const STOP_AT_DOLLARS = 1;
const SURE = 0.7; // the handler's bar for the shared cache

/**
 * Card-network categories that point to a clear Schedule C category. Vendors in
 * any other category are left out of the accuracy score. Written before any
 * answer was seen.
 */
const EXPECTED: Array<[RegExp, string[]]> = [
  [/AIRLINE|AIR CARRIER|^DELTA$|LODGING|HOTEL|MARRIOTT|HILTON|HYATT|EXTENDED STAY|PASSENGER RAILWAY|TRAVEL AGENC/i, ['Travel']],
  [/RESTAURANT|CATERER/i, ['Meals']],
  [/ADVERTISING SERVICES/i, ['Advertising']],
  [/STATIONERY|POSTAL SERVICES|POSTAGE/i, ['Office Expense', 'Supplies']],
  [/AUTOMOTIVE PARTS|SERVICE STATION|FUEL|TOLLS|PARKING/i, ['Car & Truck Expenses', 'Travel']],
  [/INSURANCE/i, ['Insurance']],
  [/LEGAL SERVICES|ACCOUNTING/i, ['Legal & Professional']],
  [/TELECOM|TELEPHONE|CABLE/i, ['Utilities']],
  [/EQUIPMENT RENTAL/i, ['Rent - Equipment']],
];

type Vendor = { key: string; name: string; cents: number; receipts: number; mcc: string };
type Answer = { vendor: Vendor; category: string; confidence: number; tokensIn: number; tokensOut: number };

/** The categories users really get, read from the migration that seeds them. */
const CATEGORIES = [
  ...readFileSync(new URL('../migrations/0001_initial_schema.sql', import.meta.url), 'utf8').matchAll(
    /^\s*\('([^']+)',\s*'(\d+[a-z]?)',\s*'((?:[^']|'')*)',\s*true\)/gm,
  ),
].map(([, name, line, description], i) => ({
  id: `c0000000-0000-4000-8000-${String(i).padStart(12, '0')}`,
  name,
  schedule_c_line: line,
  description: description.replaceAll("''", "'"),
  is_system: true,
}));

function mostCommon(values: string[]): string {
  const counts = new Map<string, number>();
  for (const v of values) counts.set(v, (counts.get(v) ?? 0) + 1);
  return [...counts].sort((a, b) => b[1] - a[1])[0][0];
}

function sampleVendors() {
  const groups = Map.groupBy(readPurchases('test'), (p) => normalizeVendor(p.vendor));
  groups.delete('');
  const vendors: Vendor[] = [...groups].map(([key, list]) => ({
    key,
    name: mostCommon(list.map((p) => p.vendor)),
    cents: list[0].cents,
    receipts: list.length,
    mcc: mostCommon(list.map((p) => p.mcc)),
  }));
  vendors.sort((a, b) => b.receipts - a.receipts || a.key.localeCompare(b.key));
  const rest = vendors.slice(TOP);
  const random = [...rest].sort((a, b) => roll(a.key) - roll(b.key)).slice(0, RANDOM);
  return { top: vendors.slice(0, TOP), random, restCount: rest.length, receipts: vendors.reduce((n, v) => n + v.receipts, 0) };
}

let spent = 0;

// The handler logs every failed request. This script retries, then reports once.
const complain = console.error;
console.error = () => {};

async function ask(model: (typeof MODELS)[number], vendor: Vendor, api: typeof fetch): Promise<Answer> {
  const db = new FakeSupabase();
  const receipt = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa';
  db.tables.categories = CATEGORIES;
  db.tables.receipts = [{ id: receipt, user_id: receipt, vendor: vendor.name, total_cents: vendor.cents, category_id: null }];
  let usage = { input_tokens: 0, output_tokens: 0 };
  let problem = '';

  const handle = createCategorizeReceiptHandler({
    admin: db,
    serviceRoleKey: SERVICE_KEY,
    anthropicApiKey: process.env.ANTHROPIC_API_KEY ?? 'dry-run',
    categorizeDailyLimit: 1,
    fetch: async (url, init) => {
      const body = JSON.stringify({ ...JSON.parse(String(init!.body)), ...model.request });
      const res = await api(url, { ...init, body }).catch((error) => {
        problem = `no connection (${error.cause?.code ?? error.message})`;
        throw error;
      });
      const json = await res.clone().json().catch(() => ({}));
      if (json.usage) {
        usage = json.usage;
        spent += (usage.input_tokens * model.input + usage.output_tokens * model.output) / 1e6;
      }
      problem = res.ok ? '' : `${res.status} ${json.error?.message ?? ''}`;
      return res;
    },
  });

  for (let attempt = 1; ; attempt++) {
    if (spent > STOP_AT_DOLLARS) throw new Error(`Stopped: spending passed $${STOP_AT_DOLLARS}.`);
    db.quotaUsage = {};
    const res = await handle(post({ receipt_id: receipt }, SERVICE_KEY));
    if (res.ok) {
      const { guess } = await res.json();
      const category = CATEGORIES.find((c) => c.id === guess.categoryId)!.name;
      return { vendor, category, confidence: guess.confidence, tokensIn: usage.input_tokens, tokensOut: usage.output_tokens };
    }
    if (/^40[0134]/.test(problem)) throw new Error(`The API refused the request: ${problem}`);
    if (attempt === 5) throw new Error(`"${vendor.name}" failed 5 times: ${problem || 'unreadable answer'}`);
    await new Promise((resolve) => setTimeout(resolve, 2 ** attempt * 1_000));
  }
}

async function askAll(model: (typeof MODELS)[number], vendors: Vendor[], api: typeof fetch): Promise<Answer[]> {
  const queue = [...vendors.entries()];
  const answers: Answer[] = [];
  const worker = async () => {
    for (let next = queue.shift(); next; next = queue.shift()) answers[next[0]] = await ask(model, next[1], api);
  };
  await Promise.all(Array.from({ length: PARALLEL }, worker));
  return answers;
}

const mean = (values: number[]) => values.reduce((a, b) => a + b, 0) / values.length;
/** A sure answer is cached, so it costs one call. An unsure one is asked every time. */
const calls = (a: Answer) => (a.confidence >= SURE ? 1 : a.vendor.receipts);

function report(model: (typeof MODELS)[number], answers: Answer[], sample: ReturnType<typeof sampleVendors>) {
  const top = answers.slice(0, sample.top.length);
  const random = answers.slice(sample.top.length);
  const skipShare = (tail: Answer[]) =>
    1 - (top.reduce((n, a) => n + calls(a), 0) + mean(tail.map(calls)) * sample.restCount) / sample.receipts;

  // How much the result could move with a different random 150
  const redraws = Array.from({ length: 2_000 }, () =>
    skipShare(random.map(() => random[Math.floor(Math.random() * random.length)])),
  ).sort((a, b) => a - b);
  const skip = skipShare(random);
  const costPerCall = mean(answers.map((a) => (a.tokensIn * model.input + a.tokensOut * model.output) / 1e6));
  const scored = answers.flatMap((a) => {
    const expected = EXPECTED.find(([mcc]) => mcc.test(a.vendor.mcc))?.[1];
    return expected ? [expected.includes(a.category)] : [];
  });

  const percent = (share: number) => `${(share * 100).toFixed(1)}%`;
  const dollars = (n: number) => `$${n.toFixed(4)}`;
  console.log(`\n${model.name}`);
  console.log(`  tokens per call              ${Math.round(mean(answers.map((a) => a.tokensIn)))} in, ${Math.round(mean(answers.map((a) => a.tokensOut)))} out (${dollars(costPerCall)})`);
  console.log(`  unsure about                 ${percent(mean(top.map((a) => +(a.confidence < SURE))))} of top vendors, ${percent(mean(random.map((a) => +(a.confidence < SURE))))} of the rest`);
  console.log(`  receipts that skip Claude    ${percent(skip)} (95% range ${percent(redraws[49])} to ${percent(redraws[1949])})`);
  console.log(`  cost per 1,000 receipts      ${dollars(1_000 * (1 - skip) * costPerCall)}`);
  console.log(`  matches the card category    ${scored.filter(Boolean).length} of ${scored.length} comparable vendors`);
}

/** Stands in for the API so the script can be tried without a key. */
const madeUp = (async (_url, init) => {
  const prompt = JSON.parse(String(init!.body)).messages[0].content as string;
  const answer = { category_number: 1, confidence: roll(prompt) < 0.2 ? 0.5 : 0.9, reasoning: 'made up' };
  const usage = { input_tokens: Math.round(prompt.length / 4), output_tokens: 40 };
  return Response.json({ content: [{ type: 'text', text: JSON.stringify(answer) }], usage });
}) as typeof fetch;

const dryRun = process.argv.includes('--dry-run');
if (CATEGORIES.length !== 20) throw new Error(`Expected 20 seeded categories, found ${CATEGORIES.length}`);
if (!dryRun && !process.env.ANTHROPIC_API_KEY) {
  complain('Set ANTHROPIC_API_KEY in bench/.env first, or try it with --dry-run.');
  process.exit(1);
}

const sample = sampleVendors();
const vendors = [...sample.top, ...sample.random];
console.log(dryRun ? 'DRY RUN: made-up answers, not a result.' : `Real API calls. Stops at $${STOP_AT_DOLLARS}.`);
console.log(`${vendors.length} vendors standing for ${sample.receipts} receipts, asked once per model.`);
try {
  for (const model of MODELS) {
    const answers = await askAll(model, vendors, dryRun ? madeUp : fetch);
    report(model, answers, sample);
    if (dryRun) continue;
    const file = `data/live-${model.name.split(' ')[0]}.json`;
    writeFileSync(new URL(file, import.meta.url), JSON.stringify(answers, null, 1));
    console.log(`  every answer                 bench/${file}`);
  }
} catch (error) {
  complain(`\n${(error as Error).message}`);
  process.exitCode = 1;
}
console.log(dryRun ? '\nDRY RUN: nothing above is real.' : `\nTotal spent: $${spent.toFixed(2)}`);
