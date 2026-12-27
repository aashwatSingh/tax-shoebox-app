// In-memory stand-in for the slice of supabase-js the receipt handlers use:
// from().select/update/insert/delete with eq/is/not/or/limit/maybeSingle,
// rpc(), auth.getUser(), storage.from().download/upload, functions.invoke().
// Only what the handlers call is implemented. Rows are plain objects.

// deno-lint-ignore-file no-explicit-any
type Row = Record<string, any>;
type DbError = { code?: string; message: string };
type Result = { data: any; error: DbError | null };

export const SERVICE_KEY = 'service-role-key-for-tests';

export class FakeSupabase {
  tables: Record<string, Row[]> = {
    receipts: [],
    receipt_line_items: [],
    vendor_cache: [],
    categories: [],
    email_addresses: [],
  };
  /** access token -> user id */
  users: Record<string, string> = {};
  storageObjects: Record<string, Blob> = {};
  invoked: Array<{ name: string; body: unknown }> = [];
  rpcCalls: Array<{ name: string; args: any }> = [];
  quotaUsage: Record<string, number> = {};
  quotaRpcFails = false;
  uploadsFail = false;
  /** Answers for RPCs other than consume_ai_quota. */
  rpcResults: Record<string, Result> = {};
  /** Make the next matching operation return an error. */
  failNext: { table: string; op: string; error: DbError } | null = null;
  /** Called just before an insert runs — lets a test simulate a racing writer. */
  beforeInsert: ((table: string, rows: Row[]) => void) | null = null;

  auth = {
    getUser: async (token: string): Promise<Result> => {
      const id = this.users[token];
      return id
        ? { data: { user: { id } }, error: null }
        : { data: { user: null }, error: { message: 'invalid JWT' } };
    },
  };

  storage = {
    from: (_bucket: string) => ({
      download: async (path: string): Promise<Result> => {
        const blob = this.storageObjects[path];
        return blob
          ? { data: blob, error: null }
          : { data: null, error: { message: 'Object not found' } };
      },
      upload: async (path: string, bytes: Uint8Array, opts: { contentType: string }): Promise<Result> => {
        if (this.uploadsFail) return { data: null, error: { message: 'storage is down' } };
        this.storageObjects[path] = new Blob([bytes as BlobPart], { type: opts.contentType });
        return { data: { path }, error: null };
      },
    }),
  };

  /** How functions.invoke behaves: succeed, resolve with an error, or throw. */
  invokeMode: 'ok' | 'error' | 'throw' = 'ok';

  functions = {
    invoke: async (name: string, opts: { body: unknown }): Promise<Result> => {
      this.invoked.push({ name, body: opts.body });
      if (this.invokeMode === 'throw') throw new Error('network down');
      if (this.invokeMode === 'error') return { data: null, error: { message: 'FunctionsHttpError 503' } };
      return { data: null, error: null };
    },
  };

  from(table: string) {
    return new Query(this, table);
  }

  async rpc(name: string, args: any): Promise<Result> {
    this.rpcCalls.push({ name, args });
    if (name === 'consume_ai_quota') {
      if (this.quotaRpcFails) return { data: null, error: { message: 'function does not exist' } };
      const key = `${args.p_user_id}:${args.p_kind}`;
      const used = this.quotaUsage[key] ?? 0;
      if (args.p_limit <= 0 || used >= args.p_limit) return { data: false, error: null };
      this.quotaUsage[key] = used + 1;
      return { data: true, error: null };
    }
    return this.rpcResults[name] ?? { data: null, error: null };
  }

  quotaCalls(kind: string) {
    return this.rpcCalls.filter((c) => c.name === 'consume_ai_quota' && c.args.p_kind === kind);
  }

  receipt(id: string): Row {
    const r = this.tables.receipts.find((x) => x.id === id);
    if (!r) throw new Error(`no receipt ${id}`);
    return r;
  }

  takeFailure(table: string, op: string): DbError | null {
    if (this.failNext && this.failNext.table === table && this.failNext.op === op) {
      const e = this.failNext.error;
      this.failNext = null;
      return e;
    }
    return null;
  }

  /** The unique indexes from migrations 0009 and 0011. */
  uniqueViolation(table: string, row: Row): boolean {
    const key = { vendor_cache: 'vendor_normalized', receipts: 'inbound_message_id' }[table];
    if (!key || row[key] == null) return false;
    return this.tables[table].some(
      (r) => r[key] === row[key] && (r.user_id ?? null) === (row.user_id ?? null),
    );
  }
}

class Query implements PromiseLike<Result> {
  private op: 'select' | 'update' | 'insert' | 'delete' = 'select';
  private filters: Array<(r: Row) => boolean> = [];
  private payload: any = null;
  private returning = false;
  private mode: 'many' | 'maybeSingle' = 'many';
  private max = Infinity;

  private db: FakeSupabase;
  private table: string;

  constructor(db: FakeSupabase, table: string) {
    this.db = db;
    this.table = table;
  }

  select(_cols?: string) {
    if (this.op !== 'select') this.returning = true;
    return this;
  }
  update(p: Row) {
    this.op = 'update';
    this.payload = p;
    return this;
  }
  insert(p: Row | Row[]) {
    this.op = 'insert';
    this.payload = Array.isArray(p) ? p : [p];
    return this;
  }
  delete() {
    this.op = 'delete';
    return this;
  }
  eq(col: string, val: unknown) {
    this.filters.push((r) => r[col] === val);
    return this;
  }
  lt(col: string, val: string) {
    this.filters.push((r) => r[col] != null && r[col] < val);
    return this;
  }
  is(col: string, val: null) {
    this.filters.push((r) => (r[col] ?? null) === val);
    return this;
  }
  not(col: string, op: string, val: null) {
    if (op !== 'is') throw new Error(`fake not() supports only "is", got ${op}`);
    this.filters.push((r) => (r[col] ?? null) !== val);
    return this;
  }
  or(expr: string) {
    const terms = splitTopLevel(expr).map(parseTerm);
    this.filters.push((r) => terms.some((t) => t(r)));
    return this;
  }
  limit(n: number) {
    this.max = n;
    return this;
  }
  maybeSingle() {
    this.mode = 'maybeSingle';
    return this;
  }

  then<A = Result, B = never>(
    onFulfilled?: ((v: Result) => A | PromiseLike<A>) | null,
    onRejected?: ((e: unknown) => B | PromiseLike<B>) | null,
  ): PromiseLike<A | B> {
    return Promise.resolve().then(() => this.run()).then(onFulfilled, onRejected);
  }

  private matches(): Row[] {
    return (this.db.tables[this.table] ??= []).filter((r) => this.filters.every((f) => f(r)));
  }

  private run(): Result {
    const failure = this.db.takeFailure(this.table, this.op);
    if (failure) return { data: null, error: failure };
    const rows = (this.db.tables[this.table] ??= []);

    switch (this.op) {
      case 'select': {
        const found = this.matches().slice(0, this.max).map((r) => ({ ...r }));
        if (this.mode === 'maybeSingle') {
          if (found.length > 1) return { data: null, error: { message: 'multiple rows' } };
          return { data: found[0] ?? null, error: null };
        }
        return { data: found, error: null };
      }
      case 'update': {
        const hit = this.matches();
        for (const r of hit) Object.assign(r, this.payload, { updated_at: new Date().toISOString() });
        return { data: this.returning ? hit.map((r) => ({ ...r })) : null, error: null };
      }
      case 'insert': {
        this.db.beforeInsert?.(this.table, this.payload);
        for (const row of this.payload) {
          if (this.db.uniqueViolation(this.table, row)) {
            return {
              data: null,
              error: { code: '23505', message: 'duplicate key value violates unique constraint' },
            };
          }
        }
        const added = this.payload.map((row: Row) => ({ id: crypto.randomUUID(), ...row }));
        rows.push(...added);
        if (!this.returning) return { data: null, error: null };
        return { data: this.mode === 'maybeSingle' ? { ...added[0] } : added, error: null };
      }
      case 'delete': {
        const keep = rows.filter((r) => !this.filters.every((f) => f(r)));
        this.db.tables[this.table] = keep;
        return { data: null, error: null };
      }
    }
  }
}

function splitTopLevel(expr: string): string[] {
  const out: string[] = [];
  let depth = 0;
  let cur = '';
  for (const ch of expr) {
    if (ch === '(') depth++;
    if (ch === ')') depth--;
    if (ch === ',' && depth === 0) {
      out.push(cur);
      cur = '';
    } else cur += ch;
  }
  if (cur) out.push(cur);
  return out;
}

function parseTerm(term: string): (r: Row) => boolean {
  const [col, op, ...rest] = term.split('.');
  const val = rest.join('.');
  if (op === 'is' && val === 'null') return (r) => (r[col] ?? null) === null;
  if (op === 'is' && val === 'true') return (r) => r[col] === true;
  if (op === 'eq') {
    return (r) => String(r[col]) === val;
  }
  if (op === 'in') {
    const list = val.replace(/^\(|\)$/g, '').split(',');
    return (r) => list.includes(String(r[col]));
  }
  throw new Error(`fake or() cannot parse term: ${term}`);
}

// ---------------------------------------------------------------------------
// Request / fetch helpers
// ---------------------------------------------------------------------------

export function post(body: unknown, token?: string): Request {
  const headers: Record<string, string> = { 'Content-Type': 'application/json' };
  if (token) headers.Authorization = `Bearer ${token}`;
  return new Request('https://fn.test/invoke', {
    method: 'POST',
    headers,
    body: JSON.stringify(body),
  });
}

export type FetchCall = { url: string; init: RequestInit };

/** A fetch stub that records calls and answers with `respond`. */
export function stubFetch(respond: (call: FetchCall) => Response | Promise<Response>) {
  const calls: FetchCall[] = [];
  const fn = (async (input: RequestInfo | URL, init?: RequestInit) => {
    const call = { url: String(input), init: init ?? {} };
    calls.push(call);
    return respond(call);
  }) as typeof fetch;
  return { fetch: fn, calls };
}

/**
 * A fetch that never answers on its own: only the abort signal ends it.
 *
 * AbortSignal.timeout() uses an unref'd timer, so with no real socket open
 * Node would exit before it fires and cancel every remaining test. The
 * interval stands in for that socket.
 */
export function hangingFetch() {
  return stubFetch(
    ({ init }) =>
      new Promise<Response>((_resolve, reject) => {
        const signal = init.signal;
        if (!signal) throw new Error('hangingFetch: the caller set no timeout');
        const socket = setInterval(() => {}, 1_000);
        signal.addEventListener('abort', () => {
          clearInterval(socket);
          reject(signal.reason);
        });
      }),
  );
}

/** Capture console.error output for the duration of fn. */
export async function captureErrors<T>(fn: () => Promise<T>): Promise<{ result: T; logs: string }> {
  const original = console.error;
  const lines: string[] = [];
  console.error = (...args: unknown[]) => {
    lines.push(
      args
        .map((a) => {
          if (typeof a === 'string') return a;
          try {
            return JSON.stringify(a, (_k, v) => (v instanceof Error ? `${v.name}: ${v.message}` : v));
          } catch {
            return String(a);
          }
        })
        .join(' '),
    );
  };
  try {
    const result = await fn();
    return { result, logs: lines.join('\n') };
  } finally {
    console.error = original;
  }
}
