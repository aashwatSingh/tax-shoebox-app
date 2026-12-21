import { isDemoSite, SOURCE_URL } from '../src/site';
import { Wordmark } from './Wordmark';
import styles from './SiteChrome.module.css';

export function SiteFooter() {
  return (
    <footer className={styles.footer}>
      <div className="wrap">
        <div className={styles.footerInner}>
          <Wordmark size={24} />
          <p className={styles.footerNote}>
            Tax Shoebox organizes receipts for you and your tax preparer. It is not tax advice.
          </p>
          <nav className={styles.footerLinks} aria-label="Footer">
            <a href="#ways">Ways in</a>
            <a href="#faq">Questions</a>
            {isDemoSite ? <a href="#built">How it works</a> : <a href="#waitlist">Join the waitlist</a>}
            {isDemoSite && <a href={SOURCE_URL}>Source on GitHub</a>}
          </nav>
        </div>
        <p className={styles.copyright}>© {new Date().getFullYear()} Tax Shoebox</p>
      </div>
    </footer>
  );
}
