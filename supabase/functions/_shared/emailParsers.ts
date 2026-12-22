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
  const { email, senderKnown } = readEmail(input);
  const rule = (senderKnown && SENDERS.find((r) => r.matches(email))) || GENERIC;
  return {
    vendor: senderKnown ? rule.vendor(email) : null,
    totalCents: findLabeledAmount(email.body, rule.totalLabels),
    taxCents: findLabeledAmount(email.body, rule.taxLabels),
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
  const body = `${htmlToText(input.htmlBody)}\n${input.textBody}`;
  const outer = { ...parseSender(input.from), subject: input.subject, body, date: input.date };

  const marker = body.search(/-{5,}\s*(forwarded|original) message\s*-{5,}|begin forwarded message:/i);
  if (marker < 0 && !/^\s*fwd?:/i.test(input.subject)) return { email: outer, senderKnown: true };

  const quoted = body.slice(Math.max(marker, 0)).replace(/\*/g, '');
  const header = (name: string) =>
    quoted.match(new RegExp(String.raw`^[>\s]*(?:${name}):[ \t]*(\S.*)$`, 'im'))?.[1].trim();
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

/** Block ends become line breaks, so quoted headers stay one per line. */
function htmlToText(html: string): string {
  return html
    .replace(/<(style|script)\b[^>]*>[\s\S]*?<\/\1>/gi, ' ')
    .replace(/<br\s*\/?>|<\/(?:div|p|tr|li|h[1-6]|table)>/gi, '\n')
    .replace(/<[^>]+>/g, ' ')
    .replace(/&nbsp;/g, ' ')
    .replace(/&#39;/g, "'")
    .replace(/&quot;/g, '"')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&amp;/g, '&')
    .replace(/[^\S\n]+/g, ' ');
}

// -------------------------------------------------------------------------
// Amounts and dates
// -------------------------------------------------------------------------

/**
 * The amount right after a label: "Total: $42.00", "Order Total $42.00".
 * "Subtotal" is not a "Total", and "Total before tax" is not a "Tax".
 */
function findLabeledAmount(text: string, labels: string[]): number | null {
  for (const label of labels) {
    const amount = text.match(
      new RegExp(
        String.raw`(?<![a-z])(?<!sub[\s-])(?<!before\s)${label}\s*[:\-]?\s*(?:USD|US)?\s*\$?\s*([\d,]+\.\d{2})(?!\d)`,
        'i',
      ),
    )?.[1];
    const cents = parseMoneyToCents(amount);
    if (cents) return cents;
  }
  return null;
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
