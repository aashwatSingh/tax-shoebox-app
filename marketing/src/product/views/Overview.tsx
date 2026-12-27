'use client';

import Link from 'next/link';
import { useMemo, useState } from 'react';
import { useLedger } from '../../lib/demo/store.ts';
import { formatCents } from '../../lib/ledger/money.ts';
import {
  availableYears,
  defaultYear,
  EMPTY_FILTER,
  filterReceipts,
  formatDate,
  monthlyTotals,
  summarizeYear,
} from '../../lib/ledger/summary.ts';
import { CategoryBars, MonthColumns } from '../charts';
import { Arrow, CategoryLabel, LinkButton, LoadingBlock, PageHead, SectionHead, StatusBadge, YearPicker } from '../bits';
import { PlusIcon } from '../icons';
import ui from '../ui.module.css';
import { receiptHref } from '../links';
import styles from './Overview.module.css';

export function OverviewView() {
  const ledger = useLedger();
  const today = useMemo(() => new Date(), []);
  const [picked, setPicked] = useState<number | null>(null);

  if (!ledger) {
    return (
      <>
        <PageHead title="Your shoebox" />
        <LoadingBlock rows={5} />
      </>
    );
  }

  const receipts = ledger.receipts;
  const year = picked ?? defaultYear(receipts, today.getFullYear());
  const years = availableYears(receipts, today.getFullYear());
  const summary = summarizeYear(receipts, year);
  const months = monthlyTotals(receipts, year);
  const sorted = filterReceipts(receipts, EMPTY_FILTER);
  const recent = sorted.slice(0, 5);
  const firstWaiting = sorted.find((r) => r.status === 'needs_review');
  const lineCount = summary.lines.filter((l) => l.line !== 'unc').length;
  const halfOff = summary.grossCents - summary.deductibleCents;

  if (receipts.length === 0) {
    return (
      <>
        <PageHead title="An empty shoebox" />
        <section className="ts-spread">
          <div className={`ts-leaf ts-leaf-in ${ui.leaf}`}>
            <h2>Start here</h2>
            <p>Drop a photo or PDF, paste a screenshot, or use your phone&apos;s camera.</p>
            <LinkButton href="/app/capture" variant="leaf" icon={<PlusIcon size={18} />}>
              Add your first receipt
            </LinkButton>
          </div>
        </section>
      </>
    );
  }

  return (
    <>
      <PageHead
        title="Your shoebox"
        actions={<YearPicker year={year} years={years} onChange={setPicked} />}
      />

      <section className={styles.hero} aria-label={`${year} totals`}>
        <p className={styles.heroLabel}>Business expenses in {year}</p>
        <p className={styles.heroNumber}>{formatCents(summary.grossCents)}</p>
        <p className={styles.heroSub}>
          {formatCents(summary.deductibleCents)} of it deductible
          {halfOff > 0 && <> after the 50% meals rule</>}, across {summary.businessCount}{' '}
          {summary.businessCount === 1 ? 'receipt' : 'receipts'}.
          {summary.personalCount > 0 && (
            <>
              {' '}
              {summary.personalCount} personal {summary.personalCount === 1 ? 'receipt is' : 'receipts are'} left out.
            </>
          )}
        </p>
      </section>

      <section className={`ts-spread ${styles.next}`} aria-label="What to do next">
        {summary.needsReviewCount > 0 && firstWaiting && (
          <div className={`ts-leaf ts-leaf-in ${ui.leaf}`}>
            <h2>Waiting on you</h2>
            <p>
              <mark>
                {summary.needsReviewCount} {summary.needsReviewCount === 1 ? 'receipt' : 'receipts'}
              </mark>{' '}
              {summary.needsReviewCount === 1 ? 'needs' : 'need'} a quick look: vendor, amount and category. It takes
              about ten seconds each.
            </p>
            <LinkButton href={receiptHref(firstWaiting.id)} variant="leaf">
              Start reviewing <Arrow />
            </LinkButton>
          </div>
        )}
        <div className={`ts-leaf ts-leaf-filed ${ui.leaf}`}>
          <h2>Ready for tax time</h2>
          <p>
            <mark>
              {lineCount} Schedule C {lineCount === 1 ? 'line' : 'lines'}
            </mark>{' '}
            totaled, with every receipt behind them. Hand your accountant one tidy file.
          </p>
          <LinkButton href="/app/export" variant="leaf">
            Go to export <Arrow />
          </LinkButton>
        </div>
      </section>

      <div className={styles.grid}>
        <section className={`ts-panel ts-rv ${ui.card}`}>
          <SectionHead title="Where it went" note="By Schedule C line" />
          {summary.lines.length ? (
            <CategoryBars lines={summary.lines} year={year} />
          ) : (
            <p className={styles.empty}>No business receipts with amounts in {year} yet.</p>
          )}
        </section>
        <section className={`ts-panel ts-rv ${ui.card}`}>
          <SectionHead title="By month" note={`${year}, business only`} />
          <MonthColumns months={months} year={year} today={today} />
        </section>
      </div>

      <section className={`ts-panel ts-rv ${ui.card}`}>
        <SectionHead
          title="Latest receipts"
          action={
            <Link href="/app/receipts">All receipts</Link>
          }
        />
        <ul className={styles.recentList}>
          {recent.map((r) => (
            <li key={r.id}>
              <Link href={receiptHref(r.id)} className={styles.recentRow}>
                <span className={styles.recentVendor}>{r.vendor || <em>Untitled receipt</em>}</span>
                <span className={styles.recentMeta}>
                  <span>{formatDate(r.date, { year: false })}</span>
                  <CategoryLabel receipt={r} withLine={false} />
                </span>
                <span className={styles.recentStatus}>
                  <StatusBadge receipt={r} />
                </span>
                <span className={styles.recentAmount}>{r.totalCents === null ? '—' : formatCents(r.totalCents)}</span>
              </Link>
            </li>
          ))}
        </ul>
      </section>
    </>
  );
}
