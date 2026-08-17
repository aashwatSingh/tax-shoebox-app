// =========================================================================
// Vendor email parsers
// =========================================================================
// Many receipt emails (Amazon, Uber, Lyft, DoorDash, Apple, Stripe receipts)
// don't include a PDF — the receipt IS the email. For each known sender we
// extract structured fields from the HTML/text body.
//
// Strategy: text-based regex extraction. Fast, deterministic, no API call.
// When a sender doesn't match any known parser we fall back to "generic"
// which extracts whatever it can find via heuristics, and we let Mindee
// run on any attached PDF/image as a secondary path.
//
// Rules:
//   - Each parser returns { vendor, totalCents, txnDate, ocr_provider }
//     or null if it couldn't extract enough to be useful.
//   - Parsers MUST be defensive against missing fields. We always prefer
//     "no data" over "wrong data" — wrong data trains the user's vendor
//     cache incorrectly.
//   - We rarely commit a date guess. Email received-date is usually fine
//     when the body doesn't have one explicit.
// =========================================================================

import { parseMoneyToCents } from '../_shared/types.ts';

export type EmailParseResult = {
  vendor: string;
  totalCents: number | null;
  taxCents: number | null;
  txnDate: string | null; // YYYY-MM-DD
  rawExtract: Record<string, unknown>;
  source: string; // parser name for analytics
};

type EmailInput = {
  fromEmail: string;
  subject: string;
  textBody: string;
  htmlBody: string;
  receivedAt: Date;
};

/**
 * Try every parser in order, return the first that produces a usable result.
 */
export function parseEmail(input: EmailInput): EmailParseResult | null {
  const fromLower = input.fromEmail.toLowerCase();
  const subjectLower = input.subject.toLowerCase();

  for (const parser of PARSERS) {
    if (parser.match({ fromLower, subjectLower, input })) {
      const result = safeRun(parser.name, () => parser.parse(input));
      if (result) return result;
    }
  }

  // Generic fallback — try to find ANY money + the sender domain as vendor
  return genericParse(input);
}

function safeRun<T>(name: string, fn: () => T): T | null {
  try {
    return fn();
  } catch (e) {
    console.warn(`Parser ${name} threw:`, e);
    return null;
  }
}

// -------------------------------------------------------------------------
// Helpers
// -------------------------------------------------------------------------

function stripHtml(html: string): string {
  return html
    .replace(/<style[^>]*>[\s\S]*?<\/style>/gi, ' ')
    .replace(/<script[^>]*>[\s\S]*?<\/script>/gi, ' ')
    .replace(/<[^>]+>/g, ' ')
    .replace(/&nbsp;/g, ' ')
    .replace(/&amp;/g, '&')
    .replace(/&#39;/g, "'")
    .replace(/&quot;/g, '"')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/\s+/g, ' ')
    .trim();
}

/**
 * Find the largest dollar amount in a body of text. The "total" line on a
 * receipt is almost always the largest figure on the page.
 */
function findLargestAmount(text: string): number | null {
  const matches = Array.from(
    text.matchAll(/\$\s*([\d,]+\.\d{2})/g),
  );
  if (matches.length === 0) return null;
  const values = matches
    .map((m) => parseMoneyToCents(m[1]))
    .filter((v): v is number => v != null && v > 0);
  if (values.length === 0) return null;
  return Math.max(...values);
}

/**
 * Find a labeled amount (e.g. "Total: $42.00", "Order Total $42").
 * Returns the FIRST match — most receipts put the canonical total first.
 */
function findLabeledAmount(
  text: string,
  labels: string[],
): number | null {
  for (const label of labels) {
    const re = new RegExp(
      String.raw`${label.replace(/[\\^$.*+?()[\]{}|]/g, '\\$&')}\s*[:\-]?\s*\$?\s*([\d,]+\.\d{2})`,
      'i',
    );
    const m = text.match(re);
    if (m) {
      const cents = parseMoneyToCents(m[1]);
      if (cents) return cents;
    }
  }
  return null;
}

function isoFromDate(d: Date): string {
  return d.toISOString().slice(0, 10);
}

// -------------------------------------------------------------------------
// Per-vendor parsers
// -------------------------------------------------------------------------

type Parser = {
  name: string;
  match: (ctx: {
    fromLower: string;
    subjectLower: string;
    input: EmailInput;
  }) => boolean;
  parse: (input: EmailInput) => EmailParseResult | null;
};

const PARSERS: Parser[] = [
  // Amazon
  {
    name: 'amazon',
    match: ({ fromLower }) =>
      fromLower.includes('@amazon.') ||
      fromLower.includes('auto-confirm@amazon'),
    parse: (input) => {
      const text = stripHtml(input.htmlBody) + '\n' + input.textBody;
      const total =
        findLabeledAmount(text, [
          'Order Total',
          'Grand Total',
          'Total',
        ]) ?? findLargestAmount(text);
      return {
        vendor: 'Amazon',
        totalCents: total,
        taxCents: findLabeledAmount(text, ['Estimated tax to be collected', 'Tax']),
        txnDate: isoFromDate(input.receivedAt),
        rawExtract: { subject: input.subject },
        source: 'amazon',
      };
    },
  },

  // Uber / Uber Eats
  {
    name: 'uber',
    match: ({ fromLower, subjectLower }) =>
      fromLower.includes('@uber.com') ||
      fromLower.includes('noreply@uber') ||
      subjectLower.includes('your uber receipt') ||
      subjectLower.includes('your uber eats'),
    parse: (input) => {
      const text = stripHtml(input.htmlBody) + '\n' + input.textBody;
      const isEats = /uber eats/i.test(input.subject) || /eats/i.test(text);
      const total =
        findLabeledAmount(text, ['Total', 'Total Charged', 'Grand Total']) ??
        findLargestAmount(text);
      return {
        vendor: isEats ? 'Uber Eats' : 'Uber',
        totalCents: total,
        taxCents: findLabeledAmount(text, ['Sales Tax', 'Tax', 'GST/HST']),
        txnDate: isoFromDate(input.receivedAt),
        rawExtract: { isEats },
        source: 'uber',
      };
    },
  },

  // Lyft
  {
    name: 'lyft',
    match: ({ fromLower, subjectLower }) =>
      fromLower.includes('@lyft.com') ||
      fromLower.includes('no-reply@lyft') ||
      subjectLower.includes('your ride with'),
    parse: (input) => {
      const text = stripHtml(input.htmlBody) + '\n' + input.textBody;
      const total =
        findLabeledAmount(text, ['Total', 'Ride Total', 'You paid']) ??
        findLargestAmount(text);
      return {
        vendor: 'Lyft',
        totalCents: total,
        taxCents: null,
        txnDate: isoFromDate(input.receivedAt),
        rawExtract: {},
        source: 'lyft',
      };
    },
  },

  // DoorDash
  {
    name: 'doordash',
    match: ({ fromLower, subjectLower }) =>
      fromLower.includes('@doordash.com') ||
      subjectLower.includes('order from') ||
      subjectLower.includes('doordash'),
    parse: (input) => {
      const text = stripHtml(input.htmlBody) + '\n' + input.textBody;
      const total =
        findLabeledAmount(text, ['Total', 'Total Charged', 'Order Total']) ??
        findLargestAmount(text);
      // DoorDash subject often includes the restaurant name: "Order from Joe's Pizza"
      const restMatch = input.subject.match(/order from\s+(.+?)(?:\s+is on the way|\s+confirmed|$)/i);
      const restaurant = restMatch?.[1]?.trim();
      return {
        vendor: restaurant ? `${restaurant} (DoorDash)` : 'DoorDash',
        totalCents: total,
        taxCents: findLabeledAmount(text, ['Tax', 'Sales Tax']),
        txnDate: isoFromDate(input.receivedAt),
        rawExtract: { restaurant },
        source: 'doordash',
      };
    },
  },

  // Apple (App Store, iCloud, hardware purchases)
  {
    name: 'apple',
    match: ({ fromLower }) =>
      fromLower.includes('do_not_reply@apple.com') ||
      fromLower.includes('no_reply@email.apple.com') ||
      fromLower.includes('@apple.com') && /receipt|invoice|order/i.test(fromLower),
    parse: (input) => {
      const text = stripHtml(input.htmlBody) + '\n' + input.textBody;
      const total =
        findLabeledAmount(text, ['Total', 'Order Total', 'Subtotal']) ??
        findLargestAmount(text);
      return {
        vendor: 'Apple',
        totalCents: total,
        taxCents: findLabeledAmount(text, ['Tax']),
        txnDate: isoFromDate(input.receivedAt),
        rawExtract: {},
        source: 'apple',
      };
    },
  },

  // Stripe receipts (subscription payments, common for SaaS tools)
  {
    name: 'stripe',
    match: ({ fromLower, subjectLower }) =>
      fromLower.includes('@stripe.com') ||
      fromLower.includes('receipts+') ||
      subjectLower.includes('your receipt from'),
    parse: (input) => {
      const text = stripHtml(input.htmlBody) + '\n' + input.textBody;
      // Stripe subject: "Your receipt from Acme Inc. #1234-5678"
      const vendorMatch =
        input.subject.match(/receipt from\s+(.+?)(?:\s+#|\s*$)/i);
      const vendor = vendorMatch?.[1]?.trim() ?? 'Stripe receipt';
      const total =
        findLabeledAmount(text, ['Amount paid', 'Amount', 'Total']) ??
        findLargestAmount(text);
      return {
        vendor,
        totalCents: total,
        taxCents: findLabeledAmount(text, ['Tax']),
        txnDate: isoFromDate(input.receivedAt),
        rawExtract: { stripeVendor: vendor },
        source: 'stripe',
      };
    },
  },
];

/**
 * Fallback parser used when no specific parser matches. Tries hard not to
 * commit wrong data: if we can't find a clear total, we leave it null and
 * let the user fill it in.
 */
function genericParse(input: EmailInput): EmailParseResult | null {
  const text = stripHtml(input.htmlBody) + '\n' + input.textBody;
  const total =
    findLabeledAmount(text, [
      'Order Total',
      'Grand Total',
      'Amount Paid',
      'Total',
      'Total Due',
      'You paid',
    ]) ?? null; // we DON'T fall back to largest amount here — too unreliable

  // Vendor: prefer the human display name from the From header,
  // else use the email domain.
  const senderName = extractDisplayName(input.fromEmail);
  const vendor =
    senderName ||
    domainFromEmail(input.fromEmail) ||
    'Email receipt';

  return {
    vendor,
    totalCents: total,
    taxCents: findLabeledAmount(text, ['Tax', 'Sales Tax']),
    txnDate: isoFromDate(input.receivedAt),
    rawExtract: {
      from: input.fromEmail,
      subject: input.subject,
    },
    source: 'generic',
  };
}

function extractDisplayName(fromHeader: string): string | null {
  // "Acme Co <noreply@acme.com>" -> "Acme Co"
  const m = fromHeader.match(/^"?([^"<]+)"?\s*</);
  if (m) {
    const name = m[1].trim();
    // Skip generic names that aren't useful as a vendor
    if (/^(no.?reply|sales|orders?|info|hello|support|admin)$/i.test(name)) {
      return null;
    }
    return name;
  }
  return null;
}

function domainFromEmail(email: string): string | null {
  const m = email.match(/@([^>\s]+)/);
  if (!m) return null;
  // "noreply@orders.acme.com" -> "Acme"
  const parts = m[1].toLowerCase().split('.');
  if (parts.length < 2) return null;
  // Strip TLD
  const meaningful = parts[parts.length - 2];
  return meaningful.charAt(0).toUpperCase() + meaningful.slice(1);
}
