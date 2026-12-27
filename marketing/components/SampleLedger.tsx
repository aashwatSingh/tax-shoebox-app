import { formatCents } from '../src/lib/ledger/money.ts';
import { formatDate } from '../src/lib/ledger/summary.ts';
import { AlertIcon } from '../src/product/icons';
import { SAMPLE_RECEIPTS } from './sample.ts';
import styles from './SampleLedger.module.css';

export function SampleLedger() {
  const total = SAMPLE_RECEIPTS.reduce((sum, r) => sum + r.cents, 0);

  return (
    <figure className={`ts-panel ts-rv ${styles.figure}`}>
      <table className={styles.table}>
        <caption>
          March 2026 <span>Sample data</span>
        </caption>
        <thead>
          <tr>
            <th scope="col">Date</th>
            <th scope="col">Merchant</th>
            <th scope="col" className={styles.category}>
              Schedule C line
            </th>
            <th scope="col" className={styles.amount}>
              Amount
            </th>
          </tr>
        </thead>
        <tbody>
          {SAMPLE_RECEIPTS.map((r) => (
            <tr key={r.merchant}>
              <td className={styles.date}>{formatDate(r.date, { year: false })}</td>
              <td>
                <span className={styles.merchant}>{r.merchant}</span>
                <span className={styles.inlineCategory}>
                  {r.category.name}, line {r.category.line}
                </span>
                {r.review && (
                  <span className={`ts-chip ${styles.review}`} data-tone="warn">
                    <AlertIcon size={14} />
                    Needs review
                  </span>
                )}
              </td>
              <td className={styles.category}>
                {r.category.name} <span className={styles.line}>{r.category.line}</span>
              </td>
              <td className={styles.amount}>{formatCents(r.cents)}</td>
            </tr>
          ))}
        </tbody>
        <tfoot>
          <tr>
            <th scope="row" colSpan={2}>
              Captured this month
            </th>
            <td className={styles.category} />
            <td className={styles.amount}>{formatCents(total)}</td>
          </tr>
        </tfoot>
      </table>
    </figure>
  );
}
