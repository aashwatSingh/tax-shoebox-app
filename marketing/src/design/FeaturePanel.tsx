import { ReactNode } from 'react';
import { Glitch } from './Glitch';
import styles from './FeaturePanel.module.css';

type Props = {
  /** Mono meta row across the top of the tile. */
  metaLeft: string;
  metaRight?: string;
  /** The big word inside the tile. */
  title: string;
  /** Mono meta row across the bottom of the tile. */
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
 * A violet tile with a huge word in it, and the explanation underneath.
 * Flat: a 1px line, square corners, no shadow. The word glitches on hover. The arrow only appears when the panel is actually a link, so it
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
    <article className={`ts-glitch-host ${styles.panel}`}>
      <div className={`ts-tile ts-night ${styles.visual}`}>
        <div className={styles.meta}>
          <span>{metaLeft}</span>
          {metaRight && <span>{metaRight}</span>}
        </div>
        <div className={`ts-display ${styles.title}`}>
          <Glitch>{title}</Glitch>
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
