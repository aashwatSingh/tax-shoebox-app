import styles from '../app/page.module.css';
import { WaitlistForm } from './WaitlistForm';

/** The landing page's closing block. The GitHub Pages build swaps in
 *  Closing.demo.tsx, because this one needs a server (next.config.js). */
export function Closing() {
  return (
    <section id="waitlist" className={styles.section}>
      <h2 className="ts-rv">Get on the list</h2>
      <p className="ts-rv">
        Access opens in small groups. Leave your email and, if you like, what kind of work you do, so the categories we
        start with fit.
      </p>
      <div className={`ts-panel ts-rv ${styles.waitlist}`}>
        <WaitlistForm />
      </div>
    </section>
  );
}
