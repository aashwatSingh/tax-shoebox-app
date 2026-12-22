import styles from '../app/page.module.css';
import { SOURCE_URL } from '../src/site';

const STEPS = [
  {
    title: 'It arrives',
    text: 'A photo or PDF goes to OCR. An emailed receipt is read by rules first, so the usual senders cost nothing to process.',
  },
  {
    title: 'It gets a category',
    text: 'Your own past correction wins, then a vendor cache shared by all users. Claude is asked only when neither knows the merchant.',
  },
  {
    title: 'It fails safely',
    text: 'Paid calls have daily limits. If one fails, the receipt stays open for another try instead of being filed on a guess.',
  },
  {
    title: 'It stays private',
    text: 'Row-level security keeps each account’s receipts, trips and income to itself. Those rules are tested on a real Postgres.',
  },
];

/** Replaces the waitlist in the GitHub Pages build. */
export function Closing() {
  return (
    <section id="built" className={styles.contactSection}>
      <div className="wrap">
        <div className={`${styles.contact} ts-deep`}>
          <div className={styles.contactCopy}>
            <p className={`ts-label ${styles.deepMeta}`}>
              <i className="ts-pulse" aria-hidden="true" /> Portfolio demo
            </p>
            <h2>What happens to a receipt.</h2>
            <p>
              This page is the real front end with sample data. It runs in your browser and saves
              nothing online. The steps here describe the backend, which isn&apos;t connected to the
              demo.
            </p>
            <a className={styles.deepLink} href={SOURCE_URL}>
              Read the code on GitHub <span aria-hidden="true">→</span>
            </a>
          </div>
          <ol className={styles.steps}>
            {STEPS.map((step) => (
              <li key={step.title}>
                <strong>{step.title}</strong>
                <span>{step.text}</span>
              </li>
            ))}
          </ol>
        </div>
      </div>
    </section>
  );
}
