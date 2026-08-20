'use client';

import { ReactNode, useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';

export type MenuItem = {
  label: string;
  onSelect: () => void;
  destructive?: boolean;
  disabled?: boolean;
};

type Props = {
  trigger: ReactNode;
  items: MenuItem[];
  align?: 'start' | 'end';
};

/**
 * Portal-rendered so it's never clipped by an overflow:hidden/auto
 * ancestor (brief §6) — position computed from the trigger's real
 * bounding rect rather than relying on CSS positioning context.
 */
export function Menu({ trigger, items, align = 'start' }: Props) {
  const [open, setOpen] = useState(false);
  const [activeIndex, setActiveIndex] = useState(0);
  const [pos, setPos] = useState<{ top: number; left: number } | null>(null);
  const triggerRef = useRef<HTMLDivElement>(null);
  const menuRef = useRef<HTMLDivElement>(null);

  function openMenu() {
    const rect = triggerRef.current?.getBoundingClientRect();
    if (!rect) return;
    setPos({
      top: rect.bottom + 4,
      left: align === 'end' ? rect.right : rect.left,
    });
    setActiveIndex(0);
    setOpen(true);
  }

  useEffect(() => {
    if (!open) return;
    menuRef.current?.querySelector<HTMLElement>('[role="menuitem"]')?.focus();

    function onDocClick(e: MouseEvent) {
      if (
        menuRef.current?.contains(e.target as Node) ||
        triggerRef.current?.contains(e.target as Node)
      ) {
        return;
      }
      setOpen(false);
    }
    function onKeyDown(e: KeyboardEvent) {
      if (e.key === 'Escape') {
        setOpen(false);
        triggerRef.current?.querySelector('button')?.focus();
      } else if (e.key === 'ArrowDown') {
        e.preventDefault();
        setActiveIndex((i) => Math.min(i + 1, items.length - 1));
      } else if (e.key === 'ArrowUp') {
        e.preventDefault();
        setActiveIndex((i) => Math.max(i - 1, 0));
      }
    }
    document.addEventListener('mousedown', onDocClick);
    document.addEventListener('keydown', onKeyDown);
    return () => {
      document.removeEventListener('mousedown', onDocClick);
      document.removeEventListener('keydown', onKeyDown);
    };
  }, [open, items.length]);

  useEffect(() => {
    if (open) {
      const el = menuRef.current?.querySelectorAll<HTMLElement>('[role="menuitem"]')[activeIndex];
      el?.focus();
    }
  }, [activeIndex, open]);

  return (
    <>
      <div ref={triggerRef} onClick={openMenu}>
        {trigger}
      </div>
      {open &&
        pos &&
        createPortal(
          <div
            ref={menuRef}
            role="menu"
            className="ts-menu"
            style={{
              position: 'fixed',
              top: pos.top,
              left: align === 'end' ? undefined : pos.left,
              right: align === 'end' ? window.innerWidth - pos.left : undefined,
              zIndex: 'var(--z-dropdown)',
            }}
          >
            {items.map((item, i) => (
              <button
                key={item.label}
                role="menuitem"
                type="button"
                tabIndex={-1}
                disabled={item.disabled}
                className="ts-menu-item"
                data-destructive={item.destructive || undefined}
                onClick={() => {
                  item.onSelect();
                  setOpen(false);
                }}
              >
                {item.label}
              </button>
            ))}
          </div>,
          document.body,
        )}
    </>
  );
}
