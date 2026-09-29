import styles from './SiteChrome.module.css';

/** "shoebox." — the accent period is the whole logo idea, like the portfolio's "as." */
export function Wordmark({ size = 30 }: { size?: number }) {
  return (
    <span className={styles.wordmark} style={{ fontSize: size }} aria-label="Tax Shoebox">
      shoebox<span aria-hidden="true">.</span>
    </span>
  );
}
