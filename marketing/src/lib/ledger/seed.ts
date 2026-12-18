import { localDateString } from './summary.ts';
import type { LineItem, Receipt, ReceiptSource } from './types.ts';

// Sample data for demo mode: a year of receipts for a freelance photographer
// and designer. Dates are counted back from "today" so the sample always
// looks current. Every vendor here is an ordinary public business; amounts
// are made up.

type Row = {
  days: number;
  vendor: string;
  total: number;
  tax?: number;
  cat: string | null;
  review?: { confidence: number | null };
  personal?: boolean;
  notes?: string;
  items?: LineItem[];
  pay?: string;
  source?: ReceiptSource;
};

const VISA = 'Visa ••4821';
const AMEX = 'Amex ••1009';

const ROWS: Row[] = [
  { days: 1, vendor: 'Blue Bottle Coffee', total: 1840, tax: 152, cat: 'meals', review: { confidence: 0.82 }, notes: 'Coffee with Rivera Studio, kickoff', pay: VISA, source: 'email', items: [{ description: 'Oat cortado', cents: 650 }, { description: 'Drip, large', cents: 525 }, { description: 'Morning bun', cents: 513 }] },
  { days: 2, vendor: 'B&H Photo', total: 64899, tax: 5354, cat: 'supplies', pay: AMEX, notes: 'Under the $2,500 de minimis limit', items: [{ description: 'Sigma 35mm f/1.4 DG DN Art', cents: 59545 }] },
  { days: 3, vendor: 'Uber', total: 2312, cat: 'travel', review: { confidence: 0.72 }, notes: 'Airport to hotel, Austin shoot', pay: VISA, source: 'email' },
  { days: 4, vendor: 'SQ *LUMEN PRINT LAB', total: 8600, tax: 710, cat: null, review: { confidence: null }, pay: VISA, items: [{ description: 'Giclée 16x20 (2)', cents: 7890 }] },
  { days: 5, vendor: 'Adobe', total: 5999, cat: 'office', notes: 'Creative Cloud, monthly', pay: AMEX, source: 'email' },
  { days: 6, vendor: 'Shell', total: 5841, cat: 'car-truck', pay: VISA },
  { days: 8, vendor: 'Delta Air Lines', total: 38420, cat: 'travel', notes: 'DAL to AUS round trip, client shoot', pay: AMEX, source: 'email' },
  { days: 8, vendor: 'Hyatt Regency Austin', total: 52860, tax: 7135, cat: 'travel', notes: 'Two nights', pay: AMEX },
  { days: 9, vendor: "Torchy's Tacos", total: 3214, tax: 265, cat: 'meals', review: { confidence: 0.64 }, pay: VISA, items: [{ description: 'Trailer Park (2)', cents: 1398 }, { description: 'Queso, large', cents: 899 }, { description: 'Mexican Coke (2)', cents: 652 }] },
  { days: 12, vendor: 'Staples', total: 4387, tax: 362, cat: 'office', pay: VISA, items: [{ description: 'Archival sleeves, 100 ct', cents: 2199 }, { description: 'Kraft mailers, 25 ct', cents: 1826 }] },
  { days: 14, vendor: 'Squarespace', total: 2300, cat: 'advertising', notes: 'Portfolio site, monthly', pay: AMEX, source: 'email' },
  { days: 17, vendor: 'Comcast Business', total: 11999, cat: 'utilities', notes: 'Studio internet', pay: AMEX, source: 'email' },
  { days: 20, vendor: 'Home Depot', total: 8763, tax: 723, cat: 'repairs', review: { confidence: 0.66 }, notes: 'Studio shelving brackets', pay: VISA },
  { days: 23, vendor: 'Google Ads', total: 15000, cat: 'advertising', pay: AMEX, source: 'email' },
  { days: 27, vendor: 'Hiscox', total: 4583, cat: 'insurance', notes: 'General liability, monthly', pay: AMEX, source: 'email' },
  { days: 30, vendor: "Trader Joe's", total: 6421, cat: null, personal: true, pay: VISA },
  { days: 33, vendor: 'USPS', total: 1265, cat: 'office', notes: 'Shipping prints to a client', pay: VISA },
  { days: 36, vendor: 'Adobe', total: 5999, cat: 'office', notes: 'Creative Cloud, monthly', pay: AMEX, source: 'email' },
  { days: 41, vendor: 'Chevron', total: 6202, cat: 'car-truck', pay: VISA },
  { days: 45, vendor: 'WeWork', total: 35000, cat: 'rent-other', notes: 'Hot desk, monthly', pay: AMEX, source: 'email' },
  { days: 49, vendor: 'Sweetgreen', total: 2687, tax: 222, cat: 'meals', notes: 'Lunch with Dana, art director', pay: VISA },
  { days: 54, vendor: 'Vistaprint', total: 7499, tax: 619, cat: 'advertising', notes: 'Business cards', pay: AMEX },
  { days: 60, vendor: 'Hiscox', total: 4583, cat: 'insurance', notes: 'General liability, monthly', pay: AMEX, source: 'email' },
  { days: 66, vendor: 'Adobe', total: 5999, cat: 'office', notes: 'Creative Cloud, monthly', pay: AMEX, source: 'email' },
  { days: 71, vendor: 'Blick Art Materials', total: 4312, tax: 356, cat: 'supplies', pay: VISA },
  { days: 77, vendor: 'Lyft', total: 1847, cat: 'travel', pay: VISA, source: 'email' },
  { days: 83, vendor: 'Squarespace', total: 2300, cat: 'advertising', notes: 'Portfolio site, monthly', pay: AMEX, source: 'email' },
  { days: 90, vendor: 'Comcast Business', total: 11999, cat: 'utilities', notes: 'Studio internet', pay: AMEX, source: 'email' },
  { days: 97, vendor: 'Apple Store', total: 302992, tax: 23092, cat: 'depreciation', notes: 'MacBook Pro. Section 179? Ask the CPA', pay: AMEX, items: [{ description: 'MacBook Pro 14-inch', cents: 279900 }] },
  { days: 104, vendor: 'WeWork', total: 35000, cat: 'rent-other', notes: 'Hot desk, monthly', pay: AMEX, source: 'email' },
  { days: 112, vendor: 'Texas Secretary of State', total: 5000, cat: 'taxes-licenses', notes: 'LLC franchise report', pay: VISA },
  { days: 120, vendor: 'Adobe', total: 5999, cat: 'office', notes: 'Creative Cloud, monthly', pay: AMEX, source: 'email' },
  { days: 128, vendor: 'FedEx Office', total: 3640, tax: 300, cat: 'office', notes: 'Proof prints', pay: VISA },
  { days: 137, vendor: 'Delta Air Lines', total: 41210, cat: 'travel', notes: 'DAL to SFO, Hartwell wedding', pay: AMEX, source: 'email' },
  { days: 138, vendor: 'Airbnb', total: 61400, cat: 'travel', notes: 'Three nights, Mission District', pay: AMEX, source: 'email' },
  { days: 139, vendor: 'Tartine Bakery', total: 2450, cat: 'meals', notes: 'Breakfast with the couple', pay: VISA },
  { days: 150, vendor: 'Hiscox', total: 4583, cat: 'insurance', notes: 'General liability, monthly', pay: AMEX, source: 'email' },
  { days: 163, vendor: 'Smith & Kade CPA', total: 45000, cat: 'legal-professional', notes: 'Quarterly estimate review', pay: AMEX },
  { days: 175, vendor: 'Shell', total: 5512, cat: 'car-truck', pay: VISA },
  { days: 190, vendor: 'Amazon', total: 3899, tax: 322, cat: 'supplies', pay: VISA, source: 'email', items: [{ description: 'SanDisk Extreme Pro 128GB (2)', cents: 3577 }] },
  { days: 205, vendor: 'Google Ads', total: 12000, cat: 'advertising', pay: AMEX, source: 'email' },
  { days: 220, vendor: 'Adobe', total: 5999, cat: 'office', notes: 'Creative Cloud, monthly', pay: AMEX, source: 'email' },
  { days: 240, vendor: 'Best Buy', total: 12999, tax: 1072, cat: 'supplies', notes: 'External SSD, 2TB', pay: VISA },
  { days: 262, vendor: 'WeWork', total: 35000, cat: 'rent-other', notes: 'Hot desk, monthly', pay: AMEX, source: 'email' },
  { days: 285, vendor: 'Chevron', total: 4871, cat: 'car-truck', pay: VISA },
  { days: 310, vendor: 'Hiscox', total: 4583, cat: 'insurance', notes: 'General liability, monthly', pay: AMEX, source: 'email' },
  { days: 330, vendor: 'Smith & Kade CPA', total: 85000, cat: 'legal-professional', notes: 'Last year’s return', pay: AMEX },
];

export function sampleReceipts(today: Date): Receipt[] {
  return ROWS.map((row, i) => {
    const d = new Date(today.getFullYear(), today.getMonth(), today.getDate() - row.days);
    const created = new Date(d.getFullYear(), d.getMonth(), d.getDate(), 12, i % 60).toISOString();
    const needsReview = row.review !== undefined;
    const confidence = row.review?.confidence ?? null;
    return {
      id: `sample-${String(i + 1).padStart(2, '0')}`,
      vendor: row.vendor,
      totalCents: row.total,
      taxCents: row.tax ?? null,
      date: localDateString(d),
      // Unreviewed receipts carry a suggestion instead of a confirmed category.
      categoryId: needsReview ? null : row.cat,
      suggestion: needsReview && row.cat && confidence !== null ? { categoryId: row.cat, confidence } : null,
      isBusiness: !row.personal,
      notes: row.notes ?? '',
      status: needsReview ? 'needs_review' : 'reviewed',
      source: row.source ?? 'sample',
      image: null,
      items: row.items ?? [],
      payment: row.pay ?? null,
      createdAt: created,
      updatedAt: created,
    };
  });
}
