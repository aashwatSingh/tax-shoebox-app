import { ThemeToggle } from '../src/design/ThemeToggle';
import { Wordmark } from './Wordmark';
import styles from './SiteChrome.module.css';

export function SiteHeader() {
  return (
    <header className={styles.header}>
      <div className="wrap">
        <div className={styles.bar}>
          <a href="/" className={styles.home} aria-label="Tax Shoebox, home">
            <Wordmark />
          </a>
          <nav className={styles.nav} aria-label="Primary">
            <a href="#ways">Ways in</a>
            <a href="#sample">Sample</a>
            <a href="#faq">Questions</a>
            <a href="/app" className={styles.navDemo}>
              Demo
            </a>
            <ThemeToggle />
          </nav>
        </div>
      </div>
    </header>
  );
}
