import { ReactNode } from 'react';
import styles from './FeaturePanel.module.css';

type Props = {
  /** Mono meta row across the top of the honey-oak block. */
  metaLeft: string;
  metaRight?: string;
  /** The big word inside the honey-oak block. */
  title: string;
  /** Mono meta row across the bottom of the honey-oak block. */
  footLeft?: string;
  footRight?: string;
  /** Small mono kind label above the heading below the block. */
  kind: string;
  heading: string;
  children: ReactNode;
  tags?: string[];
  /** If set, the whole panel is a link and shows the ↗ arrow. */
  href?: string;
  linkLabel?: string;
};

/**
 * A honey-oak block with a huge word in it, and the explanation underneath —
 * the portfolio's project card. Flat: a 1px line, an 8px corner, no
 * shadow. The arrow only appears when the panel is actually a link, so it
 * never promises something that isn't there.
 */
export function FeaturePanel({
  metaLeft,
  metaRight,
  title,
  footLeft,
  footRight,
  kind,
  heading,
  children,
  tags,
  href,
  linkLabel,
}: Props) {
  return (
    <article className={styles.panel}>
      <div className={styles.visual}>
        <div className={styles.meta}>
          <span>{metaLeft}</span>
          {metaRight && <span>{metaRight}</span>}
        </div>
        <div className={styles.title}>
          <span>{title}</span>
          {href && (
            <span className={styles.arrow} aria-hidden="true">
              ↗
            </span>
          )}
        </div>
        <div className={styles.meta}>
          <span>{footLeft}</span>
          {footRight && <span>{footRight}</span>}
        </div>
      </div>
      <div className={styles.copy}>
        <span className={styles.kind}>{kind}</span>
        <h3 className={styles.heading}>{heading}</h3>
        <p className={styles.body}>{children}</p>
        {tags && tags.length > 0 && (
          <ul className={styles.tags}>
            {tags.map((t) => (
              <li key={t}>{t}</li>
            ))}
          </ul>
        )}
        {href && (
          <a className={styles.link} href={href}>
            {linkLabel ?? 'Read more'} <span aria-hidden="true">↗</span>
          </a>
        )}
      </div>
    </article>
  );
}
