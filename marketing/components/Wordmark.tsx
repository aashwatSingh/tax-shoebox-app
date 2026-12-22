import { Glitch } from '../src/design/Glitch';
import styles from './SiteChrome.module.css';

/** "SHOEBOX." in the expanded black cut; the pink period is the whole logo idea. */
export function Wordmark({ size = 26 }: { size?: number }) {
  return (
    <span className={styles.wordmark} style={{ fontSize: size }} role="img" aria-label="Tax Shoebox">
      <Glitch>shoebox</Glitch>
      <span className={styles.period}>.</span>
    </span>
  );
}
