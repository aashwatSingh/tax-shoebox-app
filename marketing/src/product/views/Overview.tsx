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
import { CategoryLabel, LinkButton, LoadingBlock, PageHead, SectionHead, StatusBadge } from '../bits';
import { ArrowRightIcon, PlusIcon } from '../icons';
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
        <PageHead index="01" label="Overview" title="Your shoebox" />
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
  const halfOff = summary.grossCents - summary.deductibleCents;

  const yearPicker = (
    <label className={styles.yearPick}>
      <span>Tax year</span>
      <select value={year} onChange={(e) => setPicked(Number(e.target.value))}>
        {years.map((y) => (
          <option key={y} value={y}>
            {y}
          </option>
        ))}
      </select>
    </label>
  );

  if (receipts.length === 0) {
    return (
      <>
        <PageHead index="01" label="Overview" title={<>An empty shoebox<em>.</em></>} />
        <div className={`${ui.closing} ts-deep`}>
          <div>
            <p className={ui.closingMeta}>Start here</p>
            <h2>Add your first receipt.</h2>
            <p>Drop a photo or PDF, paste a screenshot, or use your phone&apos;s camera.</p>
          </div>
          <LinkButton href="/app/capture" variant="deep" icon={<PlusIcon size={18} />}>
            Add receipts
          </LinkButton>
        </div>
      </>
    );
  }

  return (
    <>
      <PageHead index="01" label="Overview" title={<>Your shoebox<em>.</em></>} actions={yearPicker} />

      <section className={styles.hero} aria-label={`${year} totals`}>
        <p className={styles.heroLabel}>Business expenses in {year}</p>
        <p className={`ts-figure ${styles.heroNumber}`}>{formatCents(summary.grossCents)}</p>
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

      {summary.needsReviewCount > 0 && firstWaiting && (
        <section className={`${ui.panel} ${styles.review} ts-tile ts-night`}>
          <div>
            <p className={styles.panelMeta}>
              <i className="ts-pulse" aria-hidden="true" /> Waiting on you
            </p>
            <h2>
              {summary.needsReviewCount} {summary.needsReviewCount === 1 ? 'receipt needs' : 'receipts need'} a quick look.
            </h2>
            <p>Check the vendor, amount and category. It takes about ten seconds each.</p>
          </div>
          <LinkButton href={receiptHref(firstWaiting.id)} variant="primary" icon={<ArrowRightIcon size={18} />}>
            Start reviewing
          </LinkButton>
        </section>
      )}

      <div className={styles.grid}>
        <section className={ui.card}>
          <SectionHead title="Where it went" note="By Schedule C line" />
          {summary.lines.length ? (
            <CategoryBars lines={summary.lines} year={year} />
          ) : (
            <p className={styles.empty}>No business receipts with amounts in {year} yet.</p>
          )}
        </section>
        <section className={ui.card}>
          <SectionHead title="By month" note={`${year}, business only`} />
          <MonthColumns months={months} year={year} today={today} />
        </section>
      </div>

      <section className={styles.recent}>
        <SectionHead
          title="Latest receipts"
          action={
            <Link href="/app/receipts" className={styles.more}>
              All receipts <ArrowRightIcon size={16} />
            </Link>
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

      <section className={`${ui.closing} ts-deep`}>
        <div>
          <p className={ui.closingMeta}>For tax time</p>
          <h2>Hand your accountant one tidy file.</h2>
          <p>Line-by-line Schedule C totals and every receipt behind them, as CSV or a printable summary.</p>
        </div>
        <LinkButton href="/app/export" variant="deep" icon={<ArrowRightIcon size={18} />}>
          Go to export
        </LinkButton>
      </section>
    </>
  );
}
