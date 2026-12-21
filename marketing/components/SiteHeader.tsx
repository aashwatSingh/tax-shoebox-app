import { ThemeToggle } from '../src/design/ThemeToggle';
import { Wordmark } from './Wordmark';
import styles from './SiteChrome.module.css';

/** Sits over the hero, so it has no background of its own. */
export function SiteHeader() {
  return (
    <header className={styles.header}>
      <div className="wrap">
        <div className={styles.bar}>
          <a href="/" className={`ts-glitch-host ${styles.home}`} aria-label="Tax Shoebox, home">
            <Wordmark />
          </a>
          <nav className={styles.nav} aria-label="Primary">
            <a href="#ways">Ways in</a>
            <a href="#sample">Sample</a>
            <a href="#faq">Questions</a>
            <a href="/app" className={styles.navDemo}>
              <i className="ts-pulse" aria-hidden="true" /> Demo
            </a>
            <ThemeToggle />
          </nav>
        </div>
      </div>
    </header>
  );
}
