// Caller authentication for Edge Functions that touch a single receipt.
//
// Supabase's platform-level `verify_jwt` check only proves the bearer token
// is *a* valid project JWT — the public anon key passes it. So every
// function that loads a receipt with the service-role client must work out
// who is calling and check ownership itself.
//
// Two kinds of caller are accepted:
//   * service — another Edge Function (process-receipt chaining into
//               categorize-receipt, inbound-email) calling with the service
//               role key. Trusted to act on any receipt.
//   * user    — a signed-in user's session JWT, verified with Supabase Auth.
//               May only act on receipts they own.

export type Caller = { kind: 'service' } | { kind: 'user'; userId: string };

export function bearerToken(req: Request): string | null {
  const header = req.headers.get('Authorization') ?? '';
  const match = header.match(/^Bearer\s+(\S+)\s*$/i);
  return match ? match[1] : null;
}

// Constant-time string comparison. Hashing first means the comparison runs
// over two fixed-length digests, so neither content nor length leaks.
export async function timingSafeEqual(a: string, b: string): Promise<boolean> {
  const enc = new TextEncoder();
  const [da, db] = await Promise.all([
    crypto.subtle.digest('SHA-256', enc.encode(a)),
    crypto.subtle.digest('SHA-256', enc.encode(b)),
  ]);
  const x = new Uint8Array(da);
  const y = new Uint8Array(db);
  let diff = 0;
  for (let i = 0; i < x.length; i++) diff |= x[i] ^ y[i];
  return diff === 0;
}

export async function authenticateCaller(
  req: Request,
  // deno-lint-ignore no-explicit-any
  admin: any,
  serviceRoleKey: string,
): Promise<Caller | null> {
  const token = bearerToken(req);
  if (!token) return null;

  if (serviceRoleKey && (await timingSafeEqual(token, serviceRoleKey))) {
    return { kind: 'service' };
  }

  // getUser() asks Supabase Auth to validate the JWT (signature, expiry,
  // session not revoked). The anon key has no `sub`, so it fails here.
  const { data, error } = await admin.auth.getUser(token);
  if (error || !data?.user?.id) return null;
  return { kind: 'user', userId: data.user.id };
}

export function canAccessReceipt(caller: Caller, receiptUserId: string): boolean {
  return caller.kind === 'service' || caller.userId === receiptUserId;
}

// receipts.image_path is writable by the receipt's owner (receipts RLS), and
// the service role can read every user's folder. Before a function downloads
// a path with the service role, require it to be exactly "<user_id>/<file>"
// with a file name from a strict allowlist.
//
// An allowlist, not a blocklist: storage-js pastes the path into the request
// URL unencoded, and the URL parser treats percent-encoded dot segments
// ("%2e%2e") as "..", so "<me>/%2e%2e/<victim>/x.jpg" would pass a check for
// literal ".." and still fetch the victim's file. The allowlist also rules
// out "?", "#" and "\". Legitimate paths are "<user_id>/<receipt_id>.<ext>"
// (app thumbnails add "_thumb"); the file name must start with a letter or
// digit, which also rules out "." and "..".
const STORAGE_FILE_RE = /^[A-Za-z0-9][A-Za-z0-9_-]*(\.[A-Za-z0-9]+)?$/;

export function isOwnStoragePath(path: unknown, userId: string): boolean {
  if (typeof path !== 'string' || !userId) return false;
  const segments = path.split('/');
  return segments.length === 2 && segments[0] === userId && STORAGE_FILE_RE.test(segments[1]);
}

const UUID_RE =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export function isUuid(value: unknown): value is string {
  return typeof value === 'string' && UUID_RE.test(value);
}
