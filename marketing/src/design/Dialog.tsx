'use client';

import { ReactNode, useEffect } from 'react';
import { createPortal } from 'react-dom';
import { useFocusTrap } from './useFocusTrap';
import { Text } from './Text';

type Props = {
  open: boolean;
  onClose: () => void;
  title: string;
  children: ReactNode;
  footer?: ReactNode;
};

export function Dialog({ open, onClose, title, children, footer }: Props) {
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

  return createPortal(
    <div
      style={{
        position: 'fixed',
        inset: 0,
        zIndex: 'var(--z-dialog)',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        padding: 'var(--s-5)',
      }}
    >
      <div
        aria-hidden="true"
        onClick={onClose}
        style={{
          position: 'absolute',
          inset: 0,
          background: 'color-mix(in oklch, var(--ink-0) 45%, transparent)',
        }}
      />
      <div
        ref={containerRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby="ts-dialog-title"
        className="ts-dialog-panel"
        style={{
          position: 'relative',
          background: 'var(--paper-1)',
          border: '1px solid var(--hairline)',
          borderRadius: 'var(--radius-card)',
          padding: 'var(--s-6)',
          width: '100%',
          maxWidth: 440,
          maxHeight: '85vh',
          overflowY: 'auto',
        }}
      >
        <Text variant="h3" as="h2" id="ts-dialog-title" style={{ marginBottom: 'var(--s-4)' }}>
          {title}
        </Text>
        {children}
        {footer && (
          <div style={{ marginTop: 'var(--s-6)', display: 'flex', justifyContent: 'flex-end', gap: 'var(--s-3)' }}>
            {footer}
          </div>
        )}
      </div>
    </div>,
    document.body,
  );
}
