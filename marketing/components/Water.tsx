'use client';

import { usePathname } from 'next/navigation';
import { useEffect, useRef } from 'react';
import { startWater, type Water as Surface } from './startWater';

/**
 * The water behind every page. It lives in the root layout, so moving between pages doesn't restart
 * it. Without WebGL the canvas stays hidden and the plain background in globals.css shows.
 */
export function Water() {
  const canvas = useRef<HTMLCanvasElement>(null);
  const water = useRef<Surface | null>(null);
  const pathname = usePathname();

  useEffect(() => {
    const el = canvas.current;
    if (!el) return;
    water.current = startWater(el);
    el.dataset.live = String(water.current !== null);

    // Buttons: a soft light follows the pointer (.ts-btn in globals.css).
    const onMove = (e: PointerEvent) => {
      const button = e.target instanceof Element ? e.target.closest<HTMLElement>('.ts-btn') : null;
      if (!button) return;
      const box = button.getBoundingClientRect();
      button.style.setProperty('--mx', `${e.clientX - box.left}px`);
      button.style.setProperty('--my', `${e.clientY - box.top}px`);
    };
    document.addEventListener('pointermove', onMove, { passive: true });
    return () => {
      document.removeEventListener('pointermove', onMove);
      water.current?.stop();
      water.current = null;
    };
  }, []);

  // The site and the app have different column widths.
  useEffect(() => water.current?.measure(), [pathname]);

  return <canvas ref={canvas} className="ts-water" aria-hidden="true" />;
}
