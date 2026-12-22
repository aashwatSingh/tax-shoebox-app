/**
 * Plain text with pink and violet slice layers (.ts-glitch in globals.css).
 * They fire once when the nearest .ts-glitch-host is hovered or focused.
 */
export function Glitch({ children, className = '' }: { children: string; className?: string }) {
  return (
    <span className={`ts-glitch ${className}`} data-text={children}>
      {children}
    </span>
  );
}
