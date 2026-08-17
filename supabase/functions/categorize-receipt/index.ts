// =========================================================================
// categorize-receipt
// =========================================================================
// Decides which Schedule C category a receipt belongs to.
//
// Cascading lookup, fastest -> slowest:
//   1. User-specific override in vendor_cache (this user marked this vendor)
//   2. Global vendor_cache hit (some user already classified this vendor)
//   3. Claude Haiku categorization
//   4. "Other Expenses" fallback
//
// The key economic insight: after a few weeks of use, ~80% of receipts
// hit the cache and never call Claude. At ~$0.001/Haiku call, our marginal
// cost per receipt drops to ~$0.0002 once the cache is warm.
// =========================================================================

import { createClient } from 'https://esm.sh/@supabase/supabase-js@2.45.4';
import { handleCors, errorResponse, jsonResponse } from '../_shared/cors.ts';
import { CategoryGuess, normalizeVendor } from '../_shared/types.ts';

const ANTHROPIC_API_KEY = Deno.env.get('ANTHROPIC_API_KEY') ?? '';
const SUPABASE_URL = Deno.env.get('SUPABASE_URL')!;
const SERVICE_ROLE_KEY = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!;

const ANTHROPIC_ENDPOINT = 'https://api.anthropic.com/v1/messages';
const ANTHROPIC_MODEL = 'claude-haiku-4-5-20251001';

Deno.serve(async (req) => {
  const cors = handleCors(req);
  if (cors) return cors;

  if (req.method !== 'POST') {
    return errorResponse('Method not allowed', 405);
  }

  let receiptId: string;
  try {
    const body = await req.json();
    receiptId = body.receipt_id;
    if (!receiptId) return errorResponse('Missing receipt_id', 400);
  } catch {
    return errorResponse('Invalid JSON body', 400);
  }

  const admin = createClient(SUPABASE_URL, SERVICE_ROLE_KEY);

  // 1. Load receipt
  const { data: receipt, error: loadErr } = await admin
    .from('receipts')
    .select('id, user_id, vendor, vendor_normalized, total_cents, ocr_raw, category_id')
    .eq('id', receiptId)
    .single();

  if (loadErr || !receipt) {
    return errorResponse('Receipt not found', 404, loadErr?.message);
  }

  // Don't re-categorize if user has already set one manually
  if (receipt.category_id) {
    return jsonResponse({ ok: true, skipped: 'already_categorized' });
  }

  if (!receipt.vendor) {
    return jsonResponse({ ok: true, skipped: 'no_vendor' });
  }

  const vendorNorm =
    receipt.vendor_normalized ?? normalizeVendor(receipt.vendor);

  // 2. Try user-specific cache first
  const userHit = await lookupCache(admin, vendorNorm, receipt.user_id);
  if (userHit) {
    await applyCategory(admin, receiptId, userHit);
    await admin.rpc('bump_vendor_cache', {
      p_vendor_normalized: vendorNorm,
      p_user_id: receipt.user_id,
    });
    return jsonResponse({ ok: true, guess: userHit });
  }

  // 3. Try global cache
  const globalHit = await lookupCache(admin, vendorNorm, null);
  if (globalHit) {
    await applyCategory(admin, receiptId, globalHit);
    await admin.rpc('bump_vendor_cache', {
      p_vendor_normalized: vendorNorm,
      p_user_id: null,
    });
    return jsonResponse({ ok: true, guess: globalHit });
  }

  // 4. Fall through to Claude
  // Load the available categories so Claude can choose from them
  const { data: categories } = await admin
    .from('categories')
    .select('id, name, schedule_c_line, description')
    .or(`is_system.eq.true,user_id.eq.${receipt.user_id}`);

  if (!categories || categories.length === 0) {
    return errorResponse('No categories available to choose from', 500);
  }

  let guess: CategoryGuess;
  try {
    guess = await runClaudeCategorization({
      vendor: receipt.vendor,
      totalCents: receipt.total_cents,
      ocrRaw: receipt.ocr_raw,
      categories,
    });
  } catch (e) {
    // If Claude is down, fall back to "Other Expenses"
    const fallback = categories.find(
      (c) => c.schedule_c_line === '27a' || c.name === 'Other Expenses',
    );
    if (!fallback) {
      return errorResponse(
        `Claude categorization failed and no fallback found: ${(e as Error).message}`,
        500,
      );
    }
    guess = {
      categoryId: fallback.id,
      confidence: 0.1,
      source: 'fallback',
      reasoning: `Claude unavailable: ${(e as Error).message}`,
    };
  }

  // 5. Apply to receipt + cache the result globally for future users
  await applyCategory(admin, receiptId, guess);

  // Only cache high-confidence Claude results — low-confidence pollutes
  // the global cache for everyone.
  if (guess.source === 'claude' && guess.confidence >= 0.7) {
    await admin
      .from('vendor_cache')
      .upsert(
        {
          user_id: null,
          vendor_normalized: vendorNorm,
          vendor_display: receipt.vendor,
          category_id: guess.categoryId,
          confidence: guess.confidence,
          source: 'claude',
          hit_count: 1,
        },
        { onConflict: 'user_id,vendor_normalized' },
      );
  }

  return jsonResponse({ ok: true, guess });
});

// -------------------------------------------------------------------------
// Cache lookup
// -------------------------------------------------------------------------
async function lookupCache(
  // deno-lint-ignore no-explicit-any
  admin: any,
  vendorNorm: string,
  userId: string | null,
): Promise<CategoryGuess | null> {
  if (!vendorNorm) return null;

  const query = admin
    .from('vendor_cache')
    .select('category_id, confidence')
    .eq('vendor_normalized', vendorNorm)
    .not('category_id', 'is', null)
    .limit(1);

  const { data } = userId
    ? await query.eq('user_id', userId)
    : await query.is('user_id', null);

  if (!data || data.length === 0 || !data[0].category_id) return null;
  return {
    categoryId: data[0].category_id,
    confidence: Number(data[0].confidence ?? 0.9),
    source: userId ? 'cache_user' : 'cache_global',
  };
}

// -------------------------------------------------------------------------
// Apply chosen category to the receipt
// -------------------------------------------------------------------------
async function applyCategory(
  // deno-lint-ignore no-explicit-any
  admin: any,
  receiptId: string,
  guess: CategoryGuess,
) {
  await admin
    .from('receipts')
    .update({ category_id: guess.categoryId })
    .eq('id', receiptId);
}

// -------------------------------------------------------------------------
// Claude Haiku categorization
// -------------------------------------------------------------------------
async function runClaudeCategorization(input: {
  vendor: string;
  totalCents: number | null;
  ocrRaw: unknown;
  categories: Array<{
    id: string;
    name: string;
    schedule_c_line: string | null;
    description: string | null;
  }>;
}): Promise<CategoryGuess> {
  if (!ANTHROPIC_API_KEY) {
    throw new Error('ANTHROPIC_API_KEY not configured');
  }

  // Build the category list as a numbered menu for Claude.
  const catList = input.categories
    .map(
      (c, i) =>
        `${i + 1}. ${c.name}` +
        (c.schedule_c_line ? ` (Schedule C line ${c.schedule_c_line})` : '') +
        (c.description ? ` — ${c.description}` : ''),
    )
    .join('\n');

  const totalDollars =
    input.totalCents != null ? `$${(input.totalCents / 100).toFixed(2)}` : 'unknown';

  const prompt = `You categorize business expense receipts into IRS Schedule C categories.

Vendor: ${input.vendor}
Amount: ${totalDollars}

Available categories:
${catList}

Pick the SINGLE most likely category for a self-employed person's business expense from this vendor. Respond with ONLY a JSON object, no prose, in this exact format:

{"category_number": <integer 1-${input.categories.length}>, "confidence": <number 0.0-1.0>, "reasoning": "<one short sentence>"}

Confidence guide:
- 0.95+: vendor name unambiguously matches one category (e.g., "Geico" -> Insurance)
- 0.80-0.94: vendor type strongly suggests category (e.g., "Office Depot" -> Office Expense)
- 0.60-0.79: educated guess based on common usage
- below 0.60: genuinely uncertain`;

  const resp = await fetch(ANTHROPIC_ENDPOINT, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'x-api-key': ANTHROPIC_API_KEY,
      'anthropic-version': '2023-06-01',
    },
    body: JSON.stringify({
      model: ANTHROPIC_MODEL,
      max_tokens: 200,
      messages: [{ role: 'user', content: prompt }],
    }),
  });

  if (!resp.ok) {
    const txt = await resp.text();
    throw new Error(`Anthropic ${resp.status}: ${txt.slice(0, 200)}`);
  }

  const json = await resp.json();
  const text: string = json?.content?.[0]?.text ?? '';

  // Pull the JSON object out, even if Claude added stray prose
  const match = text.match(/\{[\s\S]*\}/);
  if (!match) {
    throw new Error(`Claude returned no JSON: ${text.slice(0, 100)}`);
  }

  let parsed: { category_number?: number; confidence?: number; reasoning?: string };
  try {
    parsed = JSON.parse(match[0]);
  } catch {
    throw new Error(`Claude returned invalid JSON: ${match[0].slice(0, 100)}`);
  }

  const idx = (parsed.category_number ?? 0) - 1;
  if (idx < 0 || idx >= input.categories.length) {
    throw new Error(`Claude picked invalid category number: ${parsed.category_number}`);
  }

  return {
    categoryId: input.categories[idx].id,
    confidence: Math.max(0, Math.min(1, parsed.confidence ?? 0.5)),
    source: 'claude',
    reasoning: parsed.reasoning,
  };
}
