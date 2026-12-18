import type { Category } from './types.ts';

// The system categories seeded in supabase/migrations/0001_initial_schema.sql,
// in the same order, with the same Schedule C lines. Names are sentence case
// for the UI. Meals are 50% deductible under IRC §274(n).
export const CATEGORIES: readonly Category[] = [
  { id: 'advertising', name: 'Advertising', line: '8', description: 'Marketing, ads, business cards, website costs', deductiblePct: 1 },
  { id: 'car-truck', name: 'Car & truck', line: '9', description: 'Gas, repairs and other actual vehicle expenses', deductiblePct: 1 },
  { id: 'contract-labor', name: 'Contract labor', line: '11', description: 'Payments to subcontractors and freelancers', deductiblePct: 1 },
  { id: 'depreciation', name: 'Depreciation', line: '13', description: 'Section 179 and other asset depreciation', deductiblePct: 1 },
  { id: 'insurance', name: 'Insurance', line: '15', description: 'Business insurance (not health)', deductiblePct: 1 },
  { id: 'interest-mortgage', name: 'Mortgage interest', line: '16a', description: 'Mortgage interest on business property', deductiblePct: 1 },
  { id: 'interest-other', name: 'Other interest', line: '16b', description: 'Business loan and credit card interest', deductiblePct: 1 },
  { id: 'legal-professional', name: 'Legal & professional', line: '17', description: 'Lawyers, accountants, professional services', deductiblePct: 1 },
  { id: 'office', name: 'Office expense', line: '18', description: 'Office supplies, software, postage', deductiblePct: 1 },
  { id: 'rent-equipment', name: 'Equipment rent', line: '20a', description: 'Equipment and machine rentals', deductiblePct: 1 },
  { id: 'rent-other', name: 'Property rent', line: '20b', description: 'Office, studio or desk rent', deductiblePct: 1 },
  { id: 'repairs', name: 'Repairs & maintenance', line: '21', description: 'Repairs to business property and equipment', deductiblePct: 1 },
  { id: 'supplies', name: 'Supplies', line: '22', description: 'Materials and supplies used in your work', deductiblePct: 1 },
  { id: 'taxes-licenses', name: 'Taxes & licenses', line: '23', description: 'Business licenses, permits, filing fees', deductiblePct: 1 },
  { id: 'travel', name: 'Travel', line: '24a', description: 'Airfare, lodging and transport for business trips', deductiblePct: 1 },
  { id: 'meals', name: 'Meals', line: '24b', description: 'Business meals (50% deductible)', deductiblePct: 0.5 },
  { id: 'utilities', name: 'Utilities', line: '25', description: 'Internet, phone and power for the business', deductiblePct: 1 },
  { id: 'wages', name: 'Wages', line: '26', description: 'Employee wages', deductiblePct: 1 },
  { id: 'other', name: 'Other expenses', line: '27a', description: "Anything that doesn't fit elsewhere", deductiblePct: 1 },
  { id: 'home-office', name: 'Home office', line: '30', description: 'Calculated separately on Form 8829', deductiblePct: 1 },
];

const BY_ID = new Map(CATEGORIES.map((c) => [c.id, c]));

export function categoryById(id: string | null | undefined): Category | null {
  return id ? BY_ID.get(id) ?? null : null;
}

/** Orders Schedule C lines the way the form does: 8, 9, …, 16a, 16b, …, 30. */
export function compareLines(a: string, b: string): number {
  const an = parseInt(a, 10);
  const bn = parseInt(b, 10);
  if (Number.isNaN(an) && Number.isNaN(bn)) return a.localeCompare(b);
  if (Number.isNaN(an)) return 1;
  if (Number.isNaN(bn)) return -1;
  return an - bn || a.localeCompare(b);
}
