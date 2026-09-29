import styles from './FAQ.module.css';

/**
 * Native <details>: keyboard and screen-reader behavior for free, closed
 * content is genuinely hidden from assistive tech, and it works with
 * JavaScript off. No state, so it's a server component.
 */
export function FAQ({ q, a }: { q: string; a: string }) {
  return (
    <details className={styles.item}>
      <summary className={styles.trigger}>
        <span>{q}</span>
        <span className={styles.plus} aria-hidden="true">
          +
        </span>
      </summary>
      <p className={styles.answer}>{a}</p>
    </details>
  );
}
