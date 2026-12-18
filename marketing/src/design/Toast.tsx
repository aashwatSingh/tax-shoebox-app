'use client';

import { createContext, ReactNode, useCallback, useContext, useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';

type ToastVariant = 'default' | 'success' | 'error';
type ToastItem = {
  id: string;
  message: string;
  variant: ToastVariant;
  actionLabel?: string;
  onAction?: () => void;
};

type ToastContextValue = {
  show: (message: string, opts?: { variant?: ToastVariant; actionLabel?: string; onAction?: () => void }) => void;
};

const ToastContext = createContext<ToastContextValue | null>(null);

/** Undo, not confirmation dialogs — brief §8. `onAction` is typically "Undo". */
export function useToast() {
  const ctx = useContext(ToastContext);
  if (!ctx) throw new Error('useToast must be used within <ToastProvider>');
  return ctx;
}

let idCounter = 0;

// A toast with an action (Undo) gets longer to reach, and none closes while
// the pointer or keyboard focus is on it.
const PLAIN_MS = 5000;
const ACTION_MS = 8000;
const RESUME_MS = 3000;

export function ToastProvider({ children }: { children: ReactNode }) {
  const [toasts, setToasts] = useState<ToastItem[]>([]);
  // Server and the client's FIRST render must agree (both render nothing
  // for the portal) — checking typeof document synchronously during
  // render differs between server and client and causes a hydration
  // mismatch. Only flip this after mount, via an effect.
  const [mounted, setMounted] = useState(false);
  useEffect(() => setMounted(true), []);

  const timers = useRef(new Map<string, ReturnType<typeof setTimeout>>());
  const dismiss = useCallback((id: string) => {
    clearTimeout(timers.current.get(id));
    timers.current.delete(id);
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);
  const schedule = useCallback(
    (id: string, ms: number) => {
      clearTimeout(timers.current.get(id));
      timers.current.set(id, setTimeout(() => dismiss(id), ms));
    },
    [dismiss],
  );
  const hold = useCallback((id: string) => {
    clearTimeout(timers.current.get(id));
    timers.current.delete(id);
  }, []);

  const show = useCallback<ToastContextValue['show']>((message, opts) => {
    const id = `toast-${++idCounter}`;
    const item: ToastItem = {
      id,
      message,
      variant: opts?.variant ?? 'default',
      actionLabel: opts?.actionLabel,
      onAction: opts?.onAction,
    };
    setToasts((prev) => [...prev, item]);
    schedule(id, item.onAction ? ACTION_MS : PLAIN_MS);
  }, [schedule]);

  return (
    <ToastContext.Provider value={{ show }}>
      {children}
      {mounted &&
        createPortal(
          <div
            aria-live="polite"
            aria-atomic="true"
            style={{
              position: 'fixed',
              // The app shell raises this above the phone tab bar.
              bottom: 'calc(var(--toast-offset, 0px) + var(--s-5))',
              left: '50%',
              transform: 'translateX(-50%)',
              zIndex: 'var(--z-toast)',
              display: 'flex',
              flexDirection: 'column',
              gap: 'var(--s-2)',
              width: 'min(360px, calc(100vw - 32px))',
            }}
          >
            {toasts.map((t) => (
              <div
                key={t.id}
                className="ts-toast"
                data-variant={t.variant}
                onMouseEnter={() => hold(t.id)}
                onMouseLeave={() => schedule(t.id, RESUME_MS)}
                onFocus={() => hold(t.id)}
                onBlur={() => schedule(t.id, RESUME_MS)}
              >
                <span>{t.message}</span>
                {t.actionLabel && t.onAction && (
                  <button
                    type="button"
                    className="ts-toast-action"
                    onClick={() => {
                      t.onAction?.();
                      dismiss(t.id);
                    }}
                  >
                    {t.actionLabel}
                  </button>
                )}
              </div>
            ))}
          </div>,
          document.body,
        )}
    </ToastContext.Provider>
  );
}
