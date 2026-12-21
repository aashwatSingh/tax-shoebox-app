import styles from './SiteChrome.module.css';

export function SiteFooter() {
  return (
    <footer className={styles.footer}>
      <div className="wrap">
        <div className={styles.footerInner}>
          <nav className={styles.footerLinks} aria-label="Footer">
            <a href="#ways">Ways in</a>
            <a href="#faq">Questions</a>
            <a href="#waitlist">Join the waitlist</a>
          </nav>
          <p className={styles.footerNote}>
            Tax Shoebox organizes receipts for you and your tax preparer. It is not tax advice.
          </p>
          <p className={styles.copyright}>© {new Date().getFullYear()} Tax Shoebox</p>
        </div>
        <p className={`ts-display ${styles.footerMark}`} aria-hidden="true">
          Tax Shoebox<span className={styles.period}>.</span>
        </p>
      </div>
    </footer>
  );
}
