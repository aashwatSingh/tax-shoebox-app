'use client';

import { useState } from 'react';

export function FAQ({ q, a }: { q: string; a: string }) {
  const [isOpen, setIsOpen] = useState(false);

  return (
    <div
      style={{
        background: 'var(--paper-elevated)',
        border: '1px solid var(--rule)',
        borderRadius: 'var(--r-md)',
        overflow: 'hidden',
      }}
    >
      <button
        onClick={() => setIsOpen(!isOpen)}
        style={{
          width: '100%',
          background: 'none',
          border: 'none',
          padding: 'var(--s-4) var(--s-5)',
          fontFamily: 'var(--serif)',
          fontSize: 18,
          fontWeight: 600,
          cursor: 'pointer',
          color: 'var(--ink)',
          letterSpacing: '-0.01em',
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center',
          gap: 12,
          textAlign: 'left',
        }}
        aria-expanded={isOpen}
      >
        <span>{q}</span>
        <span
          style={{
            color: 'var(--stamp)',
            fontWeight: 700,
            fontSize: 24,
            lineHeight: 1,
            transform: isOpen ? 'rotate(45deg)' : 'rotate(0deg)',
            transition: 'transform 0.3s cubic-bezier(0.16, 1, 0.3, 1)',
            flexShrink: 0,
            marginTop: -4,
          }}
        >
          +
        </span>
      </button>

      <div className={`faq-body ${isOpen ? 'is-open' : ''}`}>
        <div style={{ overflow: 'hidden' }}>
          <p
            style={{
              padding: '0 var(--s-5) var(--s-4)',
              color: 'var(--ink-soft)',
              fontSize: 15,
              lineHeight: 1.55,
            }}
          >
            {a}
          </p>
        </div>
      </div>
    </div>
  );
}
