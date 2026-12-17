// Per-user daily caps on paid upstream calls (Mindee OCR, Claude).
//
// Backed by public.consume_ai_quota() (migration 0009), which increments a
// per-user/per-day/per-kind counter atomically and refuses once the limit is
// reached. Counted per receipt OWNER, whoever the caller is, so an internal
// service-role call (inbound email) spends the same budget as the app.
//
// Fails closed: if the counter can't be read we do not call the paid API.

export type QuotaKind = 'ocr' | 'categorize';
export type QuotaResult = 'allowed' | 'limited' | 'error';

export const DEFAULT_OCR_DAILY_LIMIT = 50;
export const DEFAULT_CATEGORIZE_DAILY_LIMIT = 100;

export async function consumeDailyQuota(
  // deno-lint-ignore no-explicit-any
  admin: any,
  userId: string,
  kind: QuotaKind,
  limit: number,
): Promise<QuotaResult> {
  const { data, error } = await admin.rpc('consume_ai_quota', {
    p_user_id: userId,
    p_kind: kind,
    p_limit: limit,
  });
  if (error) {
    console.error(`[quota] consume_ai_quota failed (kind=${kind})`, error);
    return 'error';
  }
  return data === true ? 'allowed' : 'limited';
}

export function readLimit(raw: string | undefined, fallback: number): number {
  const n = Number.parseInt(raw ?? '', 10);
  return Number.isFinite(n) && n >= 0 ? n : fallback;
}
