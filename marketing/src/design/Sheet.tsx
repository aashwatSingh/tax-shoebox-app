'use client';

import { ReactNode, useEffect } from 'react';
import { createPortal } from 'react-dom';
import { useFocusTrap } from './useFocusTrap';
import { Text } from './Text';

type Props = {
  open: boolean;
  onClose: () => void;
  title: string;
  side?: 'right' | 'bottom';
  children: ReactNode;
};

export function Sheet({ open, onClose, title, side = 'right', children }: Props) {
  const containerRef = useFocusTrap(open);

  useEffect(() => {
    if (!open) return;
    function onKeyDown(e: KeyboardEvent) {
      if (e.key === 'Escape') onClose();
    }
    document.addEventListener('keydown', onKeyDown);
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.removeEventListener('keydown', onKeyDown);
      document.body.style.overflow = prevOverflow;
    };
  }, [open, onClose]);

  if (!open) return null;

  const panelStyle =
    side === 'right'
      ? { top: 0, right: 0, bottom: 0, width: 'min(420px, 100vw)', borderLeft: '1px solid var(--hairline)' }
      : { left: 0, right: 0, bottom: 0, maxHeight: '85vh', borderTop: '1px solid var(--hairline)', borderTopLeftRadius: 'var(--radius-card)', borderTopRightRadius: 'var(--radius-card)' };

  return createPortal(
    <div style={{ position: 'fixed', inset: 0, zIndex: 'var(--z-dialog)' }}>
      <div
        aria-hidden="true"
        onClick={onClose}
        style={{ position: 'absolute', inset: 0, background: 'color-mix(in oklch, var(--ink-0) 45%, transparent)' }}
      />
      <div
        ref={containerRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby="ts-sheet-title"
        className="ts-sheet-panel"
        data-side={side}
        style={{
          position: 'absolute',
          background: 'var(--paper-1)',
          padding: 'var(--s-6)',
          overflowY: 'auto',
          ...panelStyle,
        }}
      >
        <Text variant="h3" as="h2" id="ts-sheet-title" style={{ marginBottom: 'var(--s-4)' }}>
          {title}
        </Text>
        {children}
      </div>
    </div>,
    document.body,
  );
}
