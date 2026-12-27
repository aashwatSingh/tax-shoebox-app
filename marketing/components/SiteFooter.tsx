import { isDemoSite, SOURCE_URL } from '../src/site';
import styles from '../app/page.module.css';

export function SiteFooter() {
  return (
    <footer className={styles.footer}>
      <p>Tax Shoebox organizes receipts for you and your tax preparer. It is not tax advice.</p>
      <p>
        © {new Date().getFullYear()} Tax Shoebox
        {isDemoSite && (
          <>
            {' · '}
            <a href={SOURCE_URL}>Source on GitHub</a>
          </>
        )}
      </p>
    </footer>
  );
}
