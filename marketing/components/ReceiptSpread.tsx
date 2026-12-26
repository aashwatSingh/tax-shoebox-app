'use client';

import { useId, useState } from 'react';
import { formatCents } from '../src/lib/ledger/money.ts';
import { formatDate } from '../src/lib/ledger/summary.ts';
import { SAMPLE_RECEIPTS, type SampleReceipt } from './sample.ts';
import styles from '../app/page.module.css';

const PICKS = [
  { merchant: 'Blue Bottle Coffee', label: 'Coffee' },
  { merchant: 'Delta Air Lines', label: 'Flight' },
  { merchant: 'Adobe Creative Cloud', label: 'Software' },
].map((p) => ({ ...p, receipt: SAMPLE_RECEIPTS.find((r) => r.merchant === p.merchant)! }));

/** The whole product in one picture: a receipt on pink, and where it gets filed on violet. */
export function ReceiptSpread() {
  const [picked, setPicked] = useState(PICKS[0].merchant);
  const name = useId();
  const receipt = PICKS.find((p) => p.merchant === picked)!.receipt;

  return (
    <div className={styles.case}>
      <fieldset className={styles.pick}>
        <legend>Shown on three sample receipts</legend>
        <div>
          {PICKS.map((p) => (
            <label key={p.merchant}>
              <input type="radio" name={name} checked={p.merchant === picked} onChange={() => setPicked(p.merchant)} />
              <span>{p.label}</span>
            </label>
          ))}
        </div>
      </fieldset>
      <div aria-live="polite">
        <Leaves key={receipt.merchant} receipt={receipt} />
        <p className={styles.upshot}>
          {receipt.review
            ? 'The reader isn’t sure about this one, so it waits for you to check it.'
            : 'You can change any field before you export.'}
        </p>
      </div>
    </div>
  );
}

function Leaves({ receipt }: { receipt: SampleReceipt }) {
  const { category, cents } = receipt;
  const counts = Math.round(cents * category.deductiblePct);
  return (
    <div className="ts-spread">
      <div className="ts-leaf ts-leaf-in">
        <h2>What comes in</h2>
        <p className={styles.leafMeta}>A photo of a receipt</p>
        <p className={styles.leafText}>
          {receipt.merchant}, <mark>{formatCents(cents)}</mark>, paid on <mark>{formatDate(receipt.date)}</mark>
        </p>
      </div>
      <div className="ts-leaf ts-leaf-filed">
        <h2>What gets filed</h2>
        <p className={styles.leafMeta}>Schedule C, line {category.line}</p>
        <p className={styles.leafText}>
          Filed under <mark>{category.name}</mark>. {counts === cents ? 'All of it counts' : 'Half of it counts'}, so{' '}
          <mark>{formatCents(counts)}</mark> goes toward the deduction.
        </p>
      </div>
    </div>
  );
}
