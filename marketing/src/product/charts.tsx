import Link from 'next/link';
import { formatCents, formatCompact, niceCeiling } from '../lib/ledger/money.ts';
import type { LineTotal } from '../lib/ledger/summary.ts';
import styles from './charts.module.css';

// Two single-series charts in one violet color (--chart, validated). No
// legend: the section title says what is plotted. Text never takes the data
// color. Each has a hover/focus tooltip and a table the reader can open.

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const MONTHS_LONG = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];

/**
 * Where the money went: one bar per Schedule C line, biggest first, the
 * amount at the bar's tip. Rows link to the receipts behind them.
 */
export function CategoryBars({ lines, year, limit = 6 }: { lines: LineTotal[]; year: number; limit?: number }) {
  const sorted = [...lines].sort((a, b) => b.grossCents - a.grossCents);
  const shown = sorted.slice(0, limit);
  const rest = sorted.slice(limit);
  const max = shown[0]?.grossCents ?? 1;
  const restTotal = rest.reduce((s, l) => s + l.grossCents, 0);

  return (
    <ol className={styles.bars}>
      {shown.map((l) => {
        const pct = Math.max(1.5, (l.grossCents / max) * 100);
        const href = `/app/receipts?category=${l.categoryId ?? 'none'}&year=${year}`;
        return (
          <li key={l.line}>
            <Link href={href} className={styles.barRow}>
              <span className={styles.barName}>
                {l.name}
                <span className={styles.barLine}>{l.line === 'unc' ? '' : `Line ${l.line}`}</span>
              </span>
              <span className={styles.barTrack} aria-hidden="true">
                <span className={styles.bar} style={{ width: `${pct}%` }} />
              </span>
              <span className={styles.barValue}>{formatCents(l.grossCents)}</span>
              <span className={styles.tip} role="tooltip">
                {l.count} {l.count === 1 ? 'receipt' : 'receipts'}
                {l.deductibleCents !== l.grossCents && <> · {formatCents(l.deductibleCents)} deductible</>}
              </span>
            </Link>
          </li>
        );
      })}
      {rest.length > 0 && (
        <li className={styles.restRow}>
          <span>
            {rest.length} more {rest.length === 1 ? 'line' : 'lines'}
          </span>
          <span className={styles.barValue}>{formatCents(restTotal)}</span>
        </li>
      )}
    </ol>
  );
}

/**
 * Spending by month: twelve columns on a clean axis, the tallest one
 * labeled, months still ahead drawn as empty slots.
 */
export function MonthColumns({ months, year, today }: { months: number[]; year: number; today: Date }) {
  const max = Math.max(...months);
  const top = niceCeiling(max);
  const peak = months.indexOf(max);
  const lastMonth = year < today.getFullYear() ? 11 : year > today.getFullYear() ? -1 : today.getMonth();

  return (
    <figure className={styles.columnsFig}>
      <div className={styles.plot}>
        <div className={styles.axis} aria-hidden="true">
          {[top, top / 2, 0].map((v) => (
            <span key={v} className={styles.grid}>
              <span>{formatCompact(v)}</span>
            </span>
          ))}
        </div>
        <ol className={styles.columns} aria-label={`Business spending by month, ${year}`}>
          {months.map((v, i) => {
            const future = i > lastMonth;
            const h = top ? (v / top) * 100 : 0;
            return (
              <li
                key={i}
                className={styles.col}
                tabIndex={future ? -1 : 0}
                aria-label={future ? `${MONTHS_LONG[i]}: not yet` : `${MONTHS_LONG[i]}: ${formatCents(v)}`}
              >
                <span className={styles.colSlot}>
                  {v > 0 && <span className={styles.colBar} style={{ height: `${Math.max(h, 1.5)}%` }} />}
                  {i === peak && v > 0 && (
                    <span className={styles.peak} style={{ bottom: `${h}%` }}>
                      {formatCompact(v)}
                    </span>
                  )}
                </span>
                <span className={`${styles.colLabel} ${future ? styles.future : ''}`}>{MONTHS[i].slice(0, 1)}<span className={styles.colLabelRest}>{MONTHS[i].slice(1)}</span></span>
                {!future && (
                  <span className={styles.colTip} role="tooltip">
                    <strong>{MONTHS_LONG[i]}</strong>
                    {formatCents(v)}
                  </span>
                )}
              </li>
            );
          })}
        </ol>
      </div>
      <details className={styles.table}>
        <summary>View as table</summary>
        <table>
          <thead>
            <tr>
              <th scope="col">Month</th>
              <th scope="col">Business spending</th>
            </tr>
          </thead>
          <tbody>
            {months.map((v, i) =>
              i > lastMonth ? null : (
                <tr key={i}>
                  <th scope="row">{MONTHS_LONG[i]}</th>
                  <td>{formatCents(v)}</td>
                </tr>
              ),
            )}
          </tbody>
        </table>
      </details>
    </figure>
  );
}
