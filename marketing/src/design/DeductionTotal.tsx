'use client';

import { useEffect, useRef, useState } from 'react';

type Props = {
  cents: number;
  label?: string;
};

function easeOutExpo(t: number): number {
  return t === 1 ? 1 : 1 - Math.pow(2, -10 * t);
}

/**
 * "The most satisfying moment in the product" — brief §5. Counts up over
 * 240ms in tabular figures so the width never changes mid-count. Respects
 * prefers-reduced-motion by jumping straight to the final value.
 */
export function DeductionTotal({ cents, label = 'Estimated deductible' }: Props) {
  const [displayCents, setDisplayCents] = useState(cents);
  const prevCents = useRef(cents);
  const rafRef = useRef<number | undefined>(undefined);

  useEffect(() => {
    const from = prevCents.current;
    const to = cents;
    prevCents.current = cents;
    if (from === to) return;

    const prefersReduced =
      typeof window !== 'undefined' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    if (prefersReduced) {
      setDisplayCents(to);
      return;
    }

    const duration = 240;
    const start = performance.now();

    function tick(now: number) {
      const elapsed = now - start;
      const t = Math.min(1, elapsed / duration);
      const eased = easeOutExpo(t);
      setDisplayCents(Math.round(from + (to - from) * eased));
      if (t < 1) {
        rafRef.current = requestAnimationFrame(tick);
      }
    }
    rafRef.current = requestAnimationFrame(tick);
    return () => {
      if (rafRef.current) cancelAnimationFrame(rafRef.current);
    };
  }, [cents]);

  const formatted = new Intl.NumberFormat('en-US', {
    style: 'currency',
    currency: 'USD',
  }).format(displayCents / 100);

  return (
    <div>
      <div
        style={{
          fontFamily: 'var(--font-sans)',
          fontSize: 'clamp(2.5rem, 6vw, 4rem)',
          fontWeight: 500,
          letterSpacing: '-0.045em',
          color: 'var(--text)',
          fontVariantNumeric: 'tabular-nums',
          lineHeight: 1,
        }}
        aria-live="polite"
      >
        {formatted}
      </div>
      <div style={{ marginTop: 'var(--s-2)', color: 'var(--text-faint)', fontSize: '0.875rem' }}>
        {label}
      </div>
    </div>
  );
}
