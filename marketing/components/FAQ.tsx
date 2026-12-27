import styles from '../app/page.module.css';

/**
 * Native <details>: keyboard and screen-reader behavior for free, closed
 * content is genuinely hidden from assistive tech, and it works with
 * JavaScript off. No state, so it's a server component.
 */
export function FAQ({ q, a }: { q: string; a: string }) {
  return (
    <li>
      <details>
        <summary>
          <span>{q}</span>
          <span className="ts-chev" aria-hidden="true" />
        </summary>
        <p className={styles.answer}>{a}</p>
      </details>
    </li>
  );
}
