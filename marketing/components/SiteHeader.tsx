import Link from 'next/link';
import { ThemeToggle } from '../src/design/ThemeToggle';
import { Wordmark } from './Wordmark';
import styles from './SiteChrome.module.css';

export function SiteHeader() {
  return (
    <header className={styles.header}>
      <div className="wrap">
        <div className={styles.bar}>
          <Link href="/" className={styles.home} aria-label="Tax Shoebox, home">
            <Wordmark />
          </Link>
          <nav className={styles.nav} aria-label="Primary">
            <a href="#ways">Ways in</a>
            <a href="#sample">Sample</a>
            <a href="#faq">Questions</a>
            <Link href="/app" className={styles.navDemo}>
              Demo
            </Link>
            <ThemeToggle />
          </nav>
        </div>
      </div>
    </header>
  );
}
