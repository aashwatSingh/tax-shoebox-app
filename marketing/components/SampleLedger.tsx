import { Money } from '../src/design/Money';
import { CategoryPill } from '../src/design/CategoryPill';
import { ConfidenceIndicator } from '../src/design/ConfidenceIndicator';
import styles from './SampleLedger.module.css';

// Illustrative rows only. Categories and line numbers are real Schedule C
// lines from the seeded `categories` table; the merchants and amounts are
// made up, and the panel says so.
const ROWS = [
  { date: 'Mar 3', merchant: 'Adobe Creative Cloud', category: 'Office Expense', line: '18', cents: 5999, review: false },
  { date: 'Mar 5', merchant: 'Uber', category: 'Car & Truck Expenses', line: '9', cents: 2340, review: false },
  { date: 'Mar 8', merchant: 'Delta Air Lines', category: 'Travel', line: '24A', cents: 41260, review: false },
  { date: 'Mar 12', merchant: 'Blue Bottle Coffee', category: 'Meals', line: '24B', cents: 1875, review: true },
  { date: 'Mar 14', merchant: 'Staples', category: 'Supplies', line: '22', cents: 8612, review: false },
];

export function SampleLedger() {
  const total = ROWS.reduce((sum, r) => sum + r.cents, 0);

  return (
    <figure className={styles.figure}>
      <div className={styles.head}>
        <span className={styles.headLabel}>March 2026</span>
        <span className={styles.headLabel}>Sample data</span>
      </div>
      <table className={styles.table}>
        <caption className={styles.caption}>Receipts read and filed, sample data for March 2026</caption>
        <thead>
          <tr>
            <th scope="col">Date</th>
            <th scope="col">Merchant</th>
            <th scope="col" className={styles.catCol}>
              Schedule C line
            </th>
            <th scope="col" className={styles.amount}>
              Amount
            </th>
          </tr>
        </thead>
        <tbody>
          {ROWS.map((r) => (
            <tr key={r.merchant}>
              <td className={styles.date}>{r.date}</td>
              <td>
                <span className={styles.merchant}>{r.merchant}</span>
                <span className={styles.inlineCat}>
                  {r.category} · Line {r.line}
                </span>
                {r.review && (
                  <span className={styles.review}>
                    <ConfidenceIndicator confidence={0.42} />
                  </span>
                )}
              </td>
              <td className={styles.catCol}>
                <CategoryPill name={r.category} scheduleCLine={r.line} />
              </td>
              <td className={styles.amount}>
                <Money cents={r.cents} />
              </td>
            </tr>
          ))}
        </tbody>
        <tfoot>
          <tr>
            <th scope="row" colSpan={2}>
              Captured this month
            </th>
            <td className={styles.catCol} />
            <td className={styles.amount}>
              <Money cents={total} size="lg" />
            </td>
          </tr>
        </tfoot>
      </table>
    </figure>
  );
}
