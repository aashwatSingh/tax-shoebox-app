'use client';

import { ReactNode, useState } from 'react';
import { Inline } from './Layout';
import { Text } from './Text';

export type ActiveFilter = { id: string; label: string };

type Props = {
  search: string;
  onSearchChange: (value: string) => void;
  active: ActiveFilter[];
  onRemove: (id: string) => void;
  children?: ReactNode; // filter controls (Select/SegmentedControl etc.), shown when expanded
};

/**
 * Collapses rather than sitting as a permanent sidebar (brief §7) — the
 * search input and active-filter pills are always visible; the actual
 * filter controls tuck behind "Filters" on narrow viewports.
 */
export function FilterBar({ search, onSearchChange, active, onRemove, children }: Props) {
  const [expanded, setExpanded] = useState(false);

  return (
    <div style={{ borderBottom: '1px solid var(--line)', paddingBottom: 'var(--s-4)' }}>
      <Inline gap={3} wrap>
        <input
          className="ts-input"
          style={{ maxWidth: 280 }}
          type="search"
          placeholder="Search expenses…"
          value={search}
          onChange={(e) => onSearchChange(e.target.value)}
          aria-label="Search expenses"
        />
        {children && (
          <button
            type="button"
            className="ts-btn ts-btn-secondary"
            style={{ height: 44, paddingInline: 'var(--s-4)' }}
            aria-expanded={expanded}
            onClick={() => setExpanded((e) => !e)}
          >
            Filters
          </button>
        )}
        {active.map((f) => (
          <button
            key={f.id}
            type="button"
            className="ts-pill"
            onClick={() => onRemove(f.id)}
            style={{ cursor: 'pointer', gap: 6 }}
          >
            {f.label}
            <span aria-hidden="true" style={{ color: 'var(--text-faint)' }}>
              ×
            </span>
          </button>
        ))}
      </Inline>
      {expanded && children && (
        <div style={{ marginTop: 'var(--s-4)' }}>
          <Inline gap={4} wrap>
            {children}
          </Inline>
        </div>
      )}
      {active.length === 0 && !expanded && (
        <Text variant="caption" color="faint" style={{ marginTop: 'var(--s-2)' }}>
          No filters applied
        </Text>
      )}
    </div>
  );
}
