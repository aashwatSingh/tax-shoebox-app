import Link from 'next/link';
import type { ReactNode } from 'react';
import { categoryById } from '../lib/ledger/categories.ts';
import { LOW_CONFIDENCE, type Receipt } from '../lib/ledger/types.ts';
import { AlertIcon, CheckIcon } from './icons';
import ui from './ui.module.css';

/** The title with its actions beside it, and one line under it saying what the page is for. */
export function PageHead({ title, lede, actions }: { title: ReactNode; lede?: ReactNode; actions?: ReactNode }) {
  return (
    <header className={ui.pageHead}>
      <div className={ui.pageHeadRow}>
        <h1>{title}</h1>
        {actions && <div className={ui.pageActions}>{actions}</div>}
      </div>
      {lede && <p className={ui.lede}>{lede}</p>}
    </header>
  );
}

export function SectionHead({ title, note, action }: { title: string; note?: string; action?: ReactNode }) {
  return (
    <div className={ui.sectionHead}>
      <h2>{title}</h2>
      {note && <p>{note}</p>}
      {action && <div className={ui.sectionAction}>{action}</div>}
    </div>
  );
}

/** The year picker on the overview and the export page. */
export function YearPicker({ year, years, onChange }: { year: number; years: number[]; onChange: (year: number) => void }) {
  return (
    <label className={ui.yearPick}>
      <span>Tax year</span>
      <select className="ts-input ts-select" value={year} onChange={(e) => onChange(Number(e.target.value))}>
        {years.map((y) => (
          <option key={y} value={y}>
            {y}
          </option>
        ))}
      </select>
    </label>
  );
}

type LinkButtonProps = {
  href: string;
  children: ReactNode;
  variant?: 'primary' | 'secondary' | 'plain' | 'leaf';
  size?: 'sm' | 'md';
  icon?: ReactNode;
};

/** A link that looks like a Button, for navigation (never a <button> that routes). */
export function LinkButton({ href, children, variant = 'secondary', size = 'md', icon }: LinkButtonProps) {
  return (
    <Link href={href} className={`ts-btn ts-btn-${variant}`} data-size={size}>
      {icon}
      <span>{children}</span>
    </Link>
  );
}

/** The arrow that slides on hover, at the end of a button's label. */
export function Arrow() {
  return (
    <span className="ts-arrow" aria-hidden="true">
      →
    </span>
  );
}

export function StatusBadge({ receipt }: { receipt: Pick<Receipt, 'status'> }) {
  return receipt.status === 'needs_review' ? (
    <span className="ts-chip" data-tone="warn">
      <AlertIcon size={14} />
      Needs review
    </span>
  ) : (
    <span className="ts-chip" data-tone="ok">
      <CheckIcon size={14} />
      Reviewed
    </span>
  );
}

/** Category name with its Schedule C line, or the suggestion, or a prompt. */
export function CategoryLabel({ receipt, withLine = true }: { receipt: Receipt; withLine?: boolean }) {
  if (!receipt.isBusiness) return <span className={ui.faint}>Personal</span>;
  const cat = categoryById(receipt.categoryId);
  if (cat)
    return (
      <span className={ui.cat}>
        {cat.name}
        {withLine && <span className={ui.line}>Line {cat.line}</span>}
      </span>
    );
  const s = receipt.suggestion && categoryById(receipt.suggestion.categoryId);
  if (s && receipt.suggestion)
    return (
      <span className={ui.cat}>
        <span className={ui.suggested}>{s.name}?</span>
        <span className={ui.line}>{receipt.suggestion.confidence < LOW_CONFIDENCE ? 'Unsure' : 'Suggested'}</span>
      </span>
    );
  return <span className={ui.faint}>Not categorized</span>;
}

export function Kbd({ children }: { children: ReactNode }) {
  return <kbd className={ui.kbd}>{children}</kbd>;
}

/** Placeholder blocks while the stored data loads (one frame, usually). */
export function LoadingBlock({ rows = 4 }: { rows?: number }) {
  return (
    <div className={ui.loading} aria-busy="true" aria-label="Loading">
      {Array.from({ length: rows }, (_, i) => (
        <div key={i} className="ts-skeleton" style={{ width: `${92 - i * 11}%` }} />
      ))}
    </div>
  );
}
