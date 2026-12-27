import Link from 'next/link';
import { ThemeToggle } from '../src/design/ThemeToggle';
import { isDemoSite } from '../src/site';
import { Bar } from './Bar';
import styles from './Bar.module.css';

export function SiteHeader() {
  return (
    <Bar home="/" homeLabel="Tax Shoebox, home" label="Primary">
      <a className={styles.link} href="#ways">
        Ways in
      </a>
      <a className={styles.link} href="#sample">
        Sample
      </a>
      {isDemoSite ? (
        <a className={styles.link} href="#built">
          How it works
        </a>
      ) : (
        <a className={styles.link} href="#waitlist">
          Waitlist
        </a>
      )}
      <a className={styles.link} href="#faq">
        Questions
      </a>
      <span className={styles.end}>
        <ThemeToggle />
        <Link href="/app" className="ts-btn ts-btn-secondary" data-size="sm">
          Demo{' '}
          <span className="ts-arrow" aria-hidden="true">
            →
          </span>
        </Link>
      </span>
    </Bar>
  );
}
