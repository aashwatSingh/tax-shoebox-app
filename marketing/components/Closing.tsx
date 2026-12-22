import styles from '../app/page.module.css';
import { WaitlistForm } from './WaitlistForm';

/** The landing page's closing block. The GitHub Pages build swaps in
 *  Closing.demo.tsx, because this one needs a server (next.config.js). */
export function Closing() {
  return (
    <section id="waitlist" className={styles.contactSection}>
      <div className="wrap">
        <div className={`${styles.contact} ts-deep`}>
          <div className={styles.contactCopy}>
            <p className={`ts-label ${styles.deepMeta}`}>
              <i className="ts-pulse" aria-hidden="true" /> Private beta
            </p>
            <h2>Get on the list.</h2>
            <p>
              Access opens in small groups. Leave your email and, if you like, what kind of work you
              do, so the categories we start with fit.
            </p>
          </div>
          <WaitlistForm />
        </div>
      </div>
    </section>
  );
}
