import type { Suggestion } from './types.ts';

// Demo-mode stand-in for the categorize-receipt Edge Function: a fixed list
// of well-known merchants. It only ever proposes; a person confirms. The
// real pipeline (vendor cache, then Claude) replaces this once the app is
// connected to Supabase.

const RULES: ReadonlyArray<[categoryId: string, confidence: number, words: string[]]> = [
  ['travel', 0.9, ['delta', 'united airlines', 'american airlines', 'southwest', 'jetblue', 'alaska air', 'airbnb', 'marriott', 'hilton', 'hyatt', 'hotel']],
  ['travel', 0.72, ['uber', 'lyft', 'taxi']],
  ['car-truck', 0.88, ['shell', 'chevron', 'exxon', 'mobil', 'valero', 'arco', 'bp', 'jiffy lube', 'autozone']],
  ['meals', 0.82, ['starbucks', 'coffee', 'cafe', 'café', 'restaurant', 'grill', 'bistro', 'kitchen', 'pizza', 'tacos', 'sushi', 'doordash', 'grubhub', 'chipotle', 'sweetgreen', 'panera', 'bakery']],
  ['office', 0.9, ['staples', 'office depot', 'officemax', 'usps', 'fedex office', 'ups store']],
  ['office', 0.78, ['adobe', 'figma', 'notion', 'dropbox', 'github', 'google workspace', 'microsoft', 'zoom', 'slack', 'canva']],
  ['advertising', 0.88, ['google ads', 'meta ads', 'facebook ads', 'linkedin ads', 'vistaprint', 'squarespace', 'godaddy']],
  ['utilities', 0.85, ['comcast', 'xfinity', 'verizon', 'at&t', 't-mobile', 'spectrum']],
  ['repairs', 0.66, ['home depot', "lowe's", 'lowes', 'ace hardware']],
  ['supplies', 0.74, ['b&h', 'best buy', 'amazon', 'michaels', 'blick']],
  ['insurance', 0.88, ['state farm', 'geico', 'progressive', 'allstate', 'hiscox', 'insurance']],
  ['legal-professional', 0.8, ['cpa', 'attorney', 'law office', 'accounting', 'turbotax']],
  ['rent-other', 0.85, ['wework', 'regus', 'coworking']],
  ['taxes-licenses', 0.8, ['secretary of state', 'dmv', 'business license', 'permit']],
];

const escape = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

const COMPILED = RULES.map(([categoryId, confidence, words]) => ({
  categoryId,
  confidence,
  re: new RegExp(`(^|[^\\p{L}\\p{N}])(${words.map(escape).join('|')})($|[^\\p{L}\\p{N}])`, 'iu'),
}));

export function suggestCategory(vendor: string): Suggestion | null {
  const v = vendor.trim();
  if (!v) return null;
  for (const rule of COMPILED) {
    if (rule.re.test(v)) return { categoryId: rule.categoryId, confidence: rule.confidence };
  }
  return null;
}
