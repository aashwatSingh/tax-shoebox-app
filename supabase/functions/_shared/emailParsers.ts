// =========================================================================
// Receipt emails -> vendor, total, tax, date
// =========================================================================
// Many receipts (Amazon, Uber, Lyft, DoorDash, Apple, Stripe) arrive with no
// PDF: the email IS the receipt. Known senders get their own labels and
// vendor name; everything else goes through the same extraction with the
// sender's name as the vendor.
//
// The rule throughout: no data beats wrong data. A wrong total is a wrong
// tax return, and a wrong vendor teaches the shared vendor cache something
// false. Anything unclear is left null for the user to fill in.
// =========================================================================

import { parseMoneyToCents } from './types.ts';

export type EmailInput = {
  /** The From header: "Name <address>" or a bare address. */
  from: string;
  subject: string;
  textBody: string;
  htmlBody: string;
  /** The Date header, as sent. */
  date: string;
};

export type EmailParseResult = {
  /** Null when a forwarded email doesn't say who originally sent it. */
  vendor: string | null;
  totalCents: number | null;
  taxCents: number | null;
  /** Of the total, e.g. "USD". Null when there is no total. */
  currency: string | null;
  /** The calendar date where the sender was, YYYY-MM-DD. */
  txnDate: string | null;
  /** Which rule matched, e.g. "amazon" or "generic". */
  source: string;
};

type Email = { name: string | null; domain: string; subject: string; body: string; date: string };

type SenderRule = {
  source: string;
  matches: (email: Email) => boolean;
  vendor: (email: Email) => string | null;
  /** Labels tried in order; the most specific goes first. */
  totalLabels: string[];
  taxLabels: string[];
};

const SENDERS: SenderRule[] = [
  {
    source: 'amazon',
    matches: (e) => /(^|\.)amazon\.[a-z.]+$/.test(e.domain),
    vendor: () => 'Amazon',
    totalLabels: ['Order Total', 'Grand Total', 'Total'],
    taxLabels: ['Estimated tax to be collected', 'Estimated tax', 'Tax'],
  },
  {
    source: 'uber',
    matches: (e) => isFrom(e, 'uber.com'),
    // Ride receipts advertise Uber Eats in the footer, so the body can't decide.
    vendor: (e) => (/\buber eats\b/i.test(`${e.name} ${e.subject}`) ? 'Uber Eats' : 'Uber'),
    totalLabels: ['Total Charged', 'Grand Total', 'Total'],
    taxLabels: ['Sales Tax', 'GST/HST', 'Tax'],
  },
  {
    source: 'lyft',
    matches: (e) => isFrom(e, 'lyft.com') || isFrom(e, 'lyftmail.com'),
    vendor: () => 'Lyft',
    totalLabels: ['Ride Total', 'You paid', 'Total'],
    taxLabels: [],
  },
  {
    source: 'doordash',
    matches: (e) => isFrom(e, 'doordash.com'),
    vendor: (e) => {
      const restaurant = e.subject.match(/order from\s+(.+?)(?:\s+is on the way|\s+confirmed|$)/i)?.[1];
      return restaurant ? `${restaurant.trim()} (DoorDash)` : 'DoorDash';
    },
    totalLabels: ['Total Charged', 'Order Total', 'Total'],
    taxLabels: ['Sales Tax', 'Tax'],
  },
  {
    source: 'apple',
    matches: (e) => isFrom(e, 'apple.com'),
    vendor: () => 'Apple',
    totalLabels: ['Order Total', 'Total'],
    taxLabels: ['Tax'],
  },
  {
    // "Your receipt from Acme Inc. #1234-5678": Stripe and similar processors
    source: 'stripe',
    matches: (e) => isFrom(e, 'stripe.com') || /\byour receipt from\b/i.test(e.subject),
    vendor: (e) => e.subject.match(/receipt from\s+(.+?)(?:\s+#|\s*$)/i)?.[1]?.trim() ?? null,
    totalLabels: ['Amount paid', 'Amount', 'Total'],
    taxLabels: ['Sales Tax', 'Tax'],
  },
];

const GENERIC: SenderRule = {
  source: 'generic',
  matches: () => true,
  vendor: (e) => e.name ?? companyFromDomain(e.domain),
  totalLabels: ['Order Total', 'Grand Total', 'Amount Paid', 'Total Due', 'You paid', 'Total'],
  taxLabels: ['Sales Tax', 'Tax'],
};

export function parseEmail(input: EmailInput): EmailParseResult {
  // Runs of blanks are collapsed before any pattern runs. Patterns that skip
  // blanks in several places took seconds on an email with a few hundred.
  const { email, senderKnown } = readEmail({
    ...input,
    from: collapseBlanks(input.from),
    subject: collapseBlanks(input.subject),
  });
  const rule = (senderKnown && SENDERS.find((r) => r.matches(email))) || GENERIC;
  // Money coming back is not an expense.
  const isRefund = /\brefund/i.test(email.subject);
  const total = isRefund ? null : findLabeledAmount(email.body, rule.totalLabels);
  const tax = isRefund ? null : findLabeledAmount(email.body, rule.taxLabels);
  return {
    vendor: senderKnown ? rule.vendor(email) : null,
    totalCents: total?.cents ?? null,
    taxCents: tax && (!total || tax.currency === total.currency) ? tax.cents : null,
    currency: total?.currency ?? null,
    txnDate: calendarDate(email.date),
    source: rule.source,
  };
}

// -------------------------------------------------------------------------
// Reading the message
// -------------------------------------------------------------------------

/**
 * An email forwarded by hand comes From the user. The real sender, date and
 * subject are in the quoted header, and without it the vendor is unknown:
 * using the From header would file the receipt under the user's own name.
 */
function readEmail(input: EmailInput): { email: Email; senderKnown: boolean } {
  const body = collapseBlanks(`${htmlToText(input.htmlBody)}\n${input.textBody}`);
  const outer = { ...parseSender(input.from), subject: input.subject, body, date: input.date };

  const marker = body.search(/-{5}\s?(forwarded|original) message\s?-{5}|begin forwarded message:/i);
  if (marker < 0 && !/^\s*fwd?:/i.test(input.subject)) return { email: outer, senderKnown: true };

  const quoted = body.slice(Math.max(marker, 0)).replace(/\*/g, '');
  const header = (name: string) =>
    quoted.match(new RegExp(String.raw`^[> ]*(?:${name}): ?(\S.*)$`, 'im'))?.[1].trim();
  const from = header('From');
  return {
    email: {
      ...outer,
      ...(from ? parseSender(from) : {}),
      subject: header('Subject') ?? input.subject.replace(/^\s*fwd?:\s*/i, ''),
      date: header('Date|Sent') ?? input.date,
    },
    senderKnown: from !== undefined,
  };
}

const ROLE_NAMES = /^(no.?reply|sales|orders?|info|hello|support|admin|receipts?|billing)$/i;

function parseSender(from: string): { name: string | null; domain: string } {
  const name = from.match(/^\s*"?([^"<]*?)"?\s*</)?.[1].trim() ?? '';
  const domain = from.match(/@([^>\s\]]+)/)?.[1].toLowerCase() ?? '';
  return { name: name && !ROLE_NAMES.test(name) && !name.includes('@') ? name : null, domain };
}

function isFrom(email: Email, domain: string): boolean {
  return email.domain === domain || email.domain.endsWith(`.${domain}`);
}

/** "orders.acme.com" -> "Acme", "shop.acme.co.uk" -> "Acme" */
function companyFromDomain(domain: string): string | null {
  const parts = domain.split('.').slice(0, -1);
  if (/^(co|com|org|net|gov|ac)$/.test(parts.at(-1) ?? '')) parts.pop();
  const company = parts.at(-1);
  return company ? company[0].toUpperCase() + company.slice(1) : null;
}

/** At most one blank between words, and one line break between lines. */
function collapseBlanks(text: string): string {
  return text.replace(/\s+/g, (run) => (run.includes('\n') ? '\n' : ' '));
}

/**
 * Block and cell ends become line breaks, so quoted headers stay one per line
 * and a table cell isn't read as part of the one before it.
 */
function htmlToText(html: string): string {
  return html
    .split(/<\/(?:style|script)>/i)
    .map((part, i, all) => (i < all.length - 1 ? part.replace(/<(?:style|script)\b[\s\S]*$/i, ' ') : part))
    .join(' ')
    .replace(/<br ?\/?>|<\/(?:div|p|tr|td|th|li|h[1-6]|table)>/gi, '\n')
    .replace(/<[^<>]*>/g, ' ')
    .replace(/&nbsp;/g, ' ')
    .replace(/&#(\d{1,7}|x[\da-f]{1,6});/gi, (entity, code) => {
      const point = Number(`0${code}`.replace(/^0(?=\d)/, ''));
      return point > 0 && point <= 0x10ffff ? String.fromCodePoint(point) : entity;
    })
    .replace(/&quot;/g, '"')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&amp;/g, '&');
}

// -------------------------------------------------------------------------
// Amounts and dates
// -------------------------------------------------------------------------

type Money = { cents: number; currency: string };

/** Currencies recognized by their code. Any other mark next to an amount means "don't guess". */
const CODES = 'USD|EUR|GBP|CAD|AUD|NZD|JPY|CHF|SEK|NOK|DKK|MXN|BRL|INR|SGD|HKD|CNY|KRW|PLN|CZK|HUF|ILS|ZAR|THB|PHP|AED';

/** Words that may stand before a label without changing what it means. */
const PLAIN_WORDS = new Set([
  'your', 'the', 'order', 'grand', 'final', 'purchase', 'invoice', 'payment', 'trip', 'ride', 'booking', 'amount',
  'sales', 'estimated', 'total',
]);
/** "Estimated total" is not what was paid, though "estimated tax" is how Amazon labels the tax. */
const NOT_BEFORE_TOTAL = new Set(['estimated', 'total']);

/**
 * The amount right after a label: "Total: $42.00", "Order Total $42.00",
 * "Sales Tax 8.25%: $3.47". Labels are tried in order, and the first one that
 * appears decides: if it appears with two different amounts, there is no way
 * to tell which is right, so the answer is null.
 */
function findLabeledAmount(text: string, labels: string[]): Money | null {
  for (const label of labels) {
    const found = labeledAmounts(text, label);
    if (found.length === 0) continue;
    const same = found.every((m) => m.cents === found[0].cents && m.currency === found[0].currency);
    return same ? found[0] : null;
  }
  return null;
}

function labeledAmounts(text: string, label: string): Money[] {
  const pattern = new RegExp(
    String.raw`(?<![a-z])${label}(?:\s?\(USD\))?` +
      String.raw`(?:\s?\(?\d{1,2}(?:\.\d{1,4})?\s?%\)?)?` + // a tax rate
      String.raw`(?:\s?:|\s-(?=\s))?(\s?)` + // "- $5" is a dash, "-$5" a negative amount
      String.raw`(?:(${CODES})\s?|US)?\$?\s?(\d[\d,]*\.\d{2})(?!\d|\s?%)`,
    'gi',
  );
  const found: Money[] = [];
  for (const match of text.matchAll(pattern)) {
    if (meansSomethingElse(text.slice(Math.max(0, match.index - 40), match.index), label)) continue;

    const after = text.slice(match.index + match[0].length, match.index + match[0].length + 40);
    // A header row above a row of amounts: "Subtotal Tax Total / $40.00 $3.30 $43.30".
    // Reading the first amount would call the subtotal the total.
    if (match[0].includes('\n') && /^\s?\$?\s?\d[\d,]*\.\d{2}/.test(after)) continue;

    const currency = (match[2] ?? currencyAfter(after))?.toUpperCase();
    const cents = parseMoneyToCents(match[3]);
    if (currency && cents) found.push({ cents, currency });
  }
  return found;
}

/** "Subtotal", "Pre-tax", "excl. tax", "Refund Total" and "Items total" are not the label they end with. */
function meansSomethingElse(before: string, label: string): boolean {
  const [, word, mark] = before.match(/([a-z]+)([-.]?) ?$/i) ?? [];
  // "Estimated order total", "Refund order total"
  if (/total/i.test(label) && /\b(estimated|refund(ed)?|previous) [a-z]+ $/i.test(before)) return true;
  if (!word) return false;
  const lower = word.toLowerCase();
  // After a full stop a new sentence starts, unless it was an abbreviation
  if (mark === '.') return /^(excl|incl|ex|inc|est|approx)$/.test(lower);
  if (mark === '-') return true;
  return !PLAIN_WORDS.has(lower) || (/total/i.test(label) && NOT_BEFORE_TOTAL.has(lower));
}

/** The currency written after an amount. USD when nothing is; null for a symbol we don't read. */
function currencyAfter(after: string): string | null {
  const code = after.match(new RegExp(String.raw`^(?: ?(${CODES})\b|\n(${CODES})(?:\n|$))`));
  if (code) return code[1] ?? code[2];
  return /^\s?(?:\p{Sc}|kr\b|zł|Kč)/u.test(after) && !/^\s?\$/.test(after) ? null : 'USD';
}

const MONTHS = ['jan', 'feb', 'mar', 'apr', 'may', 'jun', 'jul', 'aug', 'sep', 'oct', 'nov', 'dec'];

/**
 * The date as written, with no time zone conversion: a receipt sent at 8pm on
 * December 31 in Dallas is already January 1 in UTC, a different tax year.
 */
export function calendarDate(text: string): string | null {
  const dayFirst = text.match(/\b(\d{1,2})\s+([a-z]{3})[a-z]*\.?,?\s+(\d{4})\b/i);
  const monthFirst = text.match(/\b([a-z]{3})[a-z]*\.?\s+(\d{1,2}),?\s+(\d{4})\b/i);
  const iso = text.match(/\b(\d{4})-(\d{2})-(\d{2})/);

  let parts: [year: number, month: number, day: number];
  if (dayFirst) parts = [+dayFirst[3], monthNumber(dayFirst[2]), +dayFirst[1]];
  else if (monthFirst) parts = [+monthFirst[3], monthNumber(monthFirst[1]), +monthFirst[2]];
  else if (iso) parts = [+iso[1], +iso[2], +iso[3]];
  else return null;

  const [year, month, day] = parts;
  const date = new Date(Date.UTC(year, month - 1, day));
  const real = date.getUTCMonth() === month - 1 && date.getUTCDate() === day;
  return real ? date.toISOString().slice(0, 10) : null;
}

function monthNumber(name: string): number {
  return MONTHS.indexOf(name.toLowerCase()) + 1;
}
