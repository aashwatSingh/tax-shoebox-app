import Link from 'next/link';
import type { ReactNode } from 'react';
import { categoryById } from '../lib/ledger/categories.ts';
import { LOW_CONFIDENCE, type Receipt } from '../lib/ledger/types.ts';
import { AlertIcon, CheckIcon } from './icons';
import ui from './ui.module.css';

/** The "01 // /overview" label, the title at full width, then a ruled row with the lede and actions. */
export function PageHead({
  index,
  label,
  title,
  lede,
  actions,
}: {
  index: string;
  label: string;
  title: ReactNode;
  lede?: ReactNode;
  actions?: ReactNode;
}) {
  return (
    <header className={ui.pageHead}>
      <p className="ts-label ts-path">
        <span>
          <b>{index}</b> {'//'} /{label.toLowerCase().replaceAll(' ', '-')}
        </span>
      </p>
      <h1 className={ui.title}>{title}</h1>
      {(lede || actions) && (
        <div className={ui.pageHeadRow}>
          {lede && <p className={`ts-editorial ${ui.lede}`}>{lede}</p>}
          {actions && <div className={ui.pageActions}>{actions}</div>}
        </div>
      )}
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

type LinkButtonProps = {
  href: string;
  children: ReactNode;
  variant?: 'primary' | 'secondary' | 'plain' | 'deep';
  size?: 'sm' | 'md';
  icon?: ReactNode;
};

/** A link that looks like a Button, for navigation (never a <button> that routes). */
export function LinkButton({ href, children, variant = 'secondary', size = 'md', icon }: LinkButtonProps) {
  return (
    <Link href={href} className={`ts-btn ts-btn-${variant} ${ui.linkBtn} ${size === 'sm' ? ui.linkBtnSm : ''}`} data-size={size}>
      {icon}
      <span>{children}</span>
    </Link>
  );
}

export function StatusBadge({ receipt }: { receipt: Pick<Receipt, 'status'> }) {
  return receipt.status === 'needs_review' ? (
    <span className={`${ui.status} ${ui.statusWarn}`}>
      <AlertIcon size={15} />
      Needs review
    </span>
  ) : (
    <span className={`${ui.status} ${ui.statusOk}`}>
      <CheckIcon size={15} />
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
