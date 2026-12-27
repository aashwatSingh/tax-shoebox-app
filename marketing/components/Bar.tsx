'use client';

import Link from 'next/link';
import { type ReactNode, useEffect, useRef } from 'react';
import styles from './Bar.module.css';

/**
 * The floating bar. It fades out while you scroll down and back in when you scroll up. Links to
 * sections of the same page get marked while their section is in view.
 */
export function Bar({ home, homeLabel, label, children }: { home: string; homeLabel: string; label: string; children: ReactNode }) {
  const bar = useRef<HTMLElement>(null);

  useEffect(() => {
    const el = bar.current;
    if (!el) return;
    let lastY = window.scrollY;
    let queued = false;
    const settle = () => {
      queued = false;
      const y = window.scrollY;
      const moved = y - lastY;
      if (y < 160 || moved < -8) delete el.dataset.hidden;
      else if (moved > 8 && !el.contains(document.activeElement)) el.dataset.hidden = '';
      if (Math.abs(moved) > 8 || y < 160) lastY = y;
    };
    const onScroll = () => {
      if (queued) return;
      queued = true;
      requestAnimationFrame(settle);
    };
    const onFocus = () => delete el.dataset.hidden;
    window.addEventListener('scroll', onScroll, { passive: true });
    el.addEventListener('focusin', onFocus);

    const links = [...el.querySelectorAll<HTMLAnchorElement>('a[href^="#"]')];
    const spy = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          const link = links.find((a) => a.hash === `#${entry.target.id}`);
          if (entry.isIntersecting) link?.setAttribute('aria-current', 'true');
          else link?.removeAttribute('aria-current');
        }
      },
      { rootMargin: '-45% 0px -50% 0px' },
    );
    for (const link of links) {
      const section = document.getElementById(link.hash.slice(1));
      if (section) spy.observe(section);
    }

    return () => {
      window.removeEventListener('scroll', onScroll);
      el.removeEventListener('focusin', onFocus);
      spy.disconnect();
    };
  }, []);

  return (
    <header ref={bar} className={styles.bar}>
      <nav className={styles.nav} aria-label={label}>
        <Link href={home} className={styles.wordmark} aria-label={homeLabel}>
          Tax Shoebox
        </Link>
        {children}
      </nav>
    </header>
  );
}
