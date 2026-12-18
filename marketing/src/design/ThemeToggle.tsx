'use client';

import styles from './ThemeToggle.module.css';

/**
 * Light/dark switch. Which icon and label show is decided in CSS from the
 * document's data-theme (or the system preference), so the server and the
 * first client render are identical — no hydration mismatch, no flash.
 * A click saves the choice; the inline script in app/layout.tsx applies it
 * before paint on the next visit.
 */
export function ThemeToggle({ tone = 'default', compact = false }: { tone?: 'default' | 'deep'; compact?: boolean }) {
  function toggle() {
    const root = document.documentElement;
    const explicit = root.getAttribute('data-theme');
    const isDark =
      explicit === 'dark' ||
      (explicit !== 'light' && window.matchMedia('(prefers-color-scheme: dark)').matches);
    const next = isDark ? 'light' : 'dark';
    root.setAttribute('data-theme', next);
    try {
      localStorage.setItem('theme', next);
    } catch {
      /* private mode: the choice just won't persist */
    }
  }

  return (
    <button
      type="button"
      className={`${styles.toggle} ${tone === 'deep' ? styles.deep : ''} ${compact ? styles.compact : ''}`}
      onClick={toggle}
      aria-label="Switch between light and dark theme"
    >
      <span className={`${styles.icon} ${styles.toDark}`} aria-hidden="true">
        <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
          <path d="M20 14.5A8 8 0 0 1 9.5 4 8 8 0 1 0 20 14.5Z" />
        </svg>
      </span>
      <span className={`${styles.icon} ${styles.toLight}`} aria-hidden="true">
        <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
          <circle cx="12" cy="12" r="4" />
          <path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4" />
        </svg>
      </span>
      <span className={`${styles.label} ${styles.toDark}`}>Dark</span>
      <span className={`${styles.label} ${styles.toLight}`}>Light</span>
    </button>
  );
}
