// Shapes the web app works with. They mirror the Supabase `receipts` and
// `categories` tables (migration 0001) closely enough that a Supabase-backed
// store can map rows onto them one-to-one; field names are camelCase here.

export type ReceiptSource = 'sample' | 'upload' | 'camera' | 'paste' | 'email';

/** needs_review: a person hasn't confirmed it yet. reviewed: they have. */
export type ReceiptStatus = 'needs_review' | 'reviewed';

export type LineItem = { description: string; cents: number };

export type ReceiptImage = {
  /** Key in the image store (IndexedDB in demo mode, a Storage path later). */
  id: string;
  name: string;
  type: string;
};

export type Suggestion = {
  categoryId: string;
  /** 0–1. Below LOW_CONFIDENCE the UI asks for a look. */
  confidence: number;
};

export type Receipt = {
  id: string;
  /** '' when nobody has filled it in yet. */
  vendor: string;
  totalCents: number | null;
  taxCents: number | null;
  /** Calendar date, YYYY-MM-DD, no time zone. */
  date: string | null;
  categoryId: string | null;
  suggestion: Suggestion | null;
  isBusiness: boolean;
  notes: string;
  status: ReceiptStatus;
  source: ReceiptSource;
  image: ReceiptImage | null;
  items: LineItem[];
  /** Card hint printed on sample receipts, e.g. "Visa ••4821". */
  payment: string | null;
  createdAt: string;
  updatedAt: string;
};

export type Category = {
  id: string;
  name: string;
  /** Schedule C line, e.g. "24b". */
  line: string;
  description: string;
  /** Share of the amount that is deductible (meals are 0.5). */
  deductiblePct: number;
};

export const LOW_CONFIDENCE = 0.7;
