'use client';

import { useEffect, useRef, useState } from 'react';
import { startSmoke } from './smoke';
import styles from './SmokeBackdrop.module.css';

/**
 * Fills its positioned parent with the smoke background. The still CSS
 * picture (.ts-bloom) renders first and stays wherever the animation can't
 * or shouldn't run; the canvas only fades in over it.
 */
export function SmokeBackdrop() {
  const canvas = useRef<HTMLCanvasElement>(null);
  const [live, setLive] = useState(false);

  useEffect(() => {
    const stop = canvas.current ? startSmoke(canvas.current) : null;
    setLive(stop !== null);
    return () => stop?.();
  }, []);

  return (
    <div className={`ts-bloom ${styles.backdrop}`} aria-hidden="true">
      <canvas ref={canvas} data-live={live} />
    </div>
  );
}
