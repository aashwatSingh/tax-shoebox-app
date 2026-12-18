'use client';

import Link from 'next/link';
import { useMemo, useState } from 'react';
import { Button } from '../../design/Button';
import { useLedger } from '../../lib/demo/store.ts';
import { receiptsCsv, summaryCsv } from '../../lib/ledger/csv.ts';
import { formatCents } from '../../lib/ledger/money.ts';
import { availableYears, defaultYear, summarizeYear, yearOf } from '../../lib/ledger/summary.ts';
import { LoadingBlock, PageHead } from '../bits';
import { AlertIcon, ExportIcon } from '../icons';
import styles from './Export.module.css';

function download(name: string, csv: string) {
  // The byte-order mark makes Excel read the file as UTF-8 (café, not cafÃ©).
  const url = URL.createObjectURL(new Blob(['﻿', csv], { type: 'text/csv;charset=utf-8' }));
  const a = document.createElement('a');
  a.href = url;
  a.download = name;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export function ExportView() {
  const ledger = useLedger();
  const today = useMemo(() => new Date(), []);
  const [picked, setPicked] = useState<number | null>(null);

  if (!ledger) {
    return (
      <>
        <PageHead index="04" label="Export" title="Ready for tax time" />
        <LoadingBlock rows={6} />
      </>
    );
  }

  const year = picked ?? defaultYear(ledger.receipts, today.getFullYear());
  const years = availableYears(ledger.receipts, today.getFullYear());
  const s = summarizeYear(ledger.receipts, year);
  const hasMeals = s.lines.some((l) => l.line === '24b');
  const hasHomeOffice = s.lines.some((l) => l.line === '30');
  // Unreviewed receipts are uncategorized by nature; only call out the rest.
  const reviewedNoCategory = ledger.receipts.filter(
    (r) => yearOf(r) === year && r.isBusiness && !r.categoryId && r.status === 'reviewed',
  ).length;

  return (
    <>
      <PageHead
        index="04"
        label="Export"
        title={<>Ready for tax time<em>.</em></>}
        lede="Schedule C totals for the year and every receipt behind them, in files your accountant can open."
        actions={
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
        }
      />

      <p className={styles.printTitle}>Tax Shoebox · Schedule C summary · {year}</p>

      {(s.needsReviewCount > 0 || reviewedNoCategory > 0) && (
        <ul className={styles.notices}>
          {s.needsReviewCount > 0 && (
            <li>
              <AlertIcon size={18} />
              <span>
                {s.needsReviewCount} {s.needsReviewCount === 1 ? 'receipt still needs' : 'receipts still need'} review.
                Until {s.needsReviewCount === 1 ? 'it has' : 'they have'} a category, the amount sits under
                Uncategorized.{' '}
                <Link href={`/app/receipts?status=needs_review&year=${year}`}>Review them</Link>
              </span>
            </li>
          )}
          {reviewedNoCategory > 0 && (
            <li>
              <AlertIcon size={18} />
              <span>
                {reviewedNoCategory} reviewed business {reviewedNoCategory === 1 ? 'receipt has' : 'receipts have'} no
                category, so {reviewedNoCategory === 1 ? 'it isn’t' : 'they aren’t'} on a Schedule C line.{' '}
                <Link href={`/app/receipts?category=none&status=reviewed&year=${year}`}>Fix them</Link>
              </span>
            </li>
          )}
        </ul>
      )}

      {s.lines.length === 0 ? (
        <div className={styles.empty}>
          <h2>Nothing to export for {year}.</h2>
          <p>Business receipts with an amount and a date in {year} will be totaled here.</p>
        </div>
      ) : (
        <div className={styles.tableWrap}>
          <table className={styles.table}>
            <caption className="sr-only">Schedule C expense totals for {year}</caption>
            <thead>
              <tr>
                <th scope="col">Line</th>
                <th scope="col">Category</th>
                <th scope="col" className={styles.num}>
                  Receipts
                </th>
                <th scope="col" className={styles.num}>
                  Total
                </th>
                <th scope="col" className={styles.num}>
                  Deductible
                </th>
              </tr>
            </thead>
            <tbody>
              {s.lines.map((l) => (
                <tr key={l.line} data-unc={l.line === 'unc' || undefined}>
                  <td className={styles.line}>{l.line === 'unc' ? '—' : l.line}</td>
                  <th scope="row">
                    {l.categoryId ? (
                      <Link href={`/app/receipts?category=${l.categoryId}&year=${year}`}>{l.name}</Link>
                    ) : (
                      <Link href={`/app/receipts?category=none&year=${year}`}>{l.name}</Link>
                    )}
                  </th>
                  <td className={styles.num}>{l.count}</td>
                  <td className={styles.num}>{formatCents(l.grossCents)}</td>
                  <td className={`${styles.num} ${styles.deductible}`}>{formatCents(l.deductibleCents)}</td>
                </tr>
              ))}
            </tbody>
            <tfoot>
              <tr>
                <td />
                <th scope="row">Total</th>
                <td className={styles.num}>{s.businessCount}</td>
                <td className={styles.num}>{formatCents(s.grossCents)}</td>
                <td className={`${styles.num} ${styles.deductible}`}>{formatCents(s.deductibleCents)}</td>
              </tr>
            </tfoot>
          </table>
          {(hasMeals || hasHomeOffice || s.personalCount > 0) && (
            <ul className={styles.footnotes}>
              {hasMeals && <li>Business meals are 50% deductible (IRC §274(n)), so the deductible column shows half of line 24b.</li>}
              {hasHomeOffice && <li>Home office costs are figured on Form 8829 before they reach line 30.</li>}
              {s.personalCount > 0 && (
                <li>
                  {s.personalCount} personal {s.personalCount === 1 ? 'receipt is' : 'receipts are'} left out of these
                  totals.
                </li>
              )}
            </ul>
          )}
        </div>
      )}

      <section className={`${styles.downloads} ts-walnut`}>
        <div>
          <h2>Take it with you.</h2>
          <p>CSV files open in Excel, Numbers and Google Sheets. Printing gives you a one-page summary.</p>
        </div>
        <div className={styles.buttons}>
          <Button
            variant="deep"
            leftIcon={<ExportIcon size={18} />}
            disabled={s.lines.length === 0}
            onClick={() => download(`tax-shoebox-${year}-schedule-c.csv`, summaryCsv(s))}
          >
            Summary (CSV)
          </Button>
          <button
            type="button"
            className={styles.ghost}
            disabled={s.businessCount + s.personalCount === 0}
            onClick={() => download(`tax-shoebox-${year}-receipts.csv`, receiptsCsv(ledger.receipts, year))}
          >
            Every receipt (CSV)
          </button>
          <button type="button" className={styles.ghost} onClick={() => window.print()} disabled={s.lines.length === 0}>
            Print or save as PDF
          </button>
        </div>
      </section>

      <p className={styles.disclaimer}>
        Tax Shoebox organizes your records. It isn&apos;t tax advice; your accountant decides what goes on the return.
      </p>
    </>
  );
}
