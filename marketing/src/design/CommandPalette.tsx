'use client';

import { useEffect, useMemo, useState } from 'react';
import { createPortal } from 'react-dom';
import { useFocusTrap } from './useFocusTrap';

export type Command = {
  id: string;
  label: string;
  hint?: string;
  onRun: () => void;
};

type Props = {
  commands: Command[];
};

/**
 * Global Cmd/Ctrl+K palette. Mount once near the app root — it listens
 * for its own trigger key, no external open state needed.
 */
export function CommandPalette({ commands }: Props) {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState('');
  const [activeIndex, setActiveIndex] = useState(0);
  const containerRef = useFocusTrap(open);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return commands;
    return commands.filter((c) => c.label.toLowerCase().includes(q));
  }, [commands, query]);

  useEffect(() => {
    function onGlobalKeyDown(e: KeyboardEvent) {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setOpen((o) => !o);
        setQuery('');
        setActiveIndex(0);
      } else if (e.key === 'Escape' && open) {
        setOpen(false);
      }
    }
    document.addEventListener('keydown', onGlobalKeyDown);
    return () => document.removeEventListener('keydown', onGlobalKeyDown);
  }, [open]);

  function onListKeyDown(e: React.KeyboardEvent) {
    if (e.key === 'ArrowDown') {
      e.preventDefault();
      setActiveIndex((i) => Math.min(i + 1, filtered.length - 1));
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      setActiveIndex((i) => Math.max(i - 1, 0));
    } else if (e.key === 'Enter' && filtered[activeIndex]) {
      filtered[activeIndex].onRun();
      setOpen(false);
    }
  }

  if (!open) return null;

  return createPortal(
    <div
      style={{
        position: 'fixed',
        inset: 0,
        zIndex: 'var(--z-dialog)',
        display: 'flex',
        alignItems: 'flex-start',
        justifyContent: 'center',
        paddingTop: '15vh',
      }}
    >
      <div
        aria-hidden="true"
        onClick={() => setOpen(false)}
        style={{ position: 'absolute', inset: 0, background: 'color-mix(in oklch, var(--ink-0) 45%, transparent)' }}
      />
      <div
        ref={containerRef}
        role="dialog"
        aria-modal="true"
        aria-label="Command palette"
        className="ts-dialog-panel"
        style={{
          position: 'relative',
          width: '100%',
          maxWidth: 480,
          background: 'var(--paper-1)',
          border: '1px solid var(--hairline)',
          borderRadius: 'var(--radius-card)',
          overflow: 'hidden',
        }}
        onKeyDown={onListKeyDown}
      >
        <input
          autoFocus
          value={query}
          onChange={(e) => {
            setQuery(e.target.value);
            setActiveIndex(0);
          }}
          placeholder="Type a command…"
          aria-label="Search commands"
          style={{
            width: '100%',
            border: 'none',
            borderBottom: '1px solid var(--hairline)',
            padding: 'var(--s-4) var(--s-5)',
            fontFamily: 'var(--font-sans)',
            fontSize: '1rem',
            background: 'transparent',
            color: 'var(--ink-1)',
            outline: 'none',
          }}
        />
        <div role="listbox" style={{ maxHeight: 320, overflowY: 'auto', padding: 'var(--s-2)' }}>
          {filtered.length === 0 && (
            <div style={{ padding: 'var(--s-4)', color: 'var(--ink-3)', fontSize: '0.875rem' }}>
              No matching commands.
            </div>
          )}
          {filtered.map((c, i) => (
            <button
              key={c.id}
              type="button"
              role="option"
              aria-selected={i === activeIndex}
              className="ts-menu-item"
              style={{
                display: 'flex',
                justifyContent: 'space-between',
                background: i === activeIndex ? 'var(--paper-2)' : undefined,
              }}
              onMouseEnter={() => setActiveIndex(i)}
              onClick={() => {
                c.onRun();
                setOpen(false);
              }}
            >
              <span>{c.label}</span>
              {c.hint && (
                <span style={{ color: 'var(--ink-3)', fontSize: '0.75rem' }}>{c.hint}</span>
              )}
            </button>
          ))}
        </div>
      </div>
    </div>,
    document.body,
  );
}
