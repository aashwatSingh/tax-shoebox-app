import { CSSProperties, ReactNode } from 'react';

type Level = 0 | 1 | 2;

type Props = {
  level?: Level;
  bordered?: boolean;
  radius?: 'input' | 'card' | 'none';
  padding?: string;
  children: ReactNode;
  style?: CSSProperties;
  className?: string;
  as?: 'div' | 'section' | 'article';
};

const LEVEL_VAR: Record<Level, string> = {
  0: 'var(--paper-0)',
  1: 'var(--paper-1)',
  2: 'var(--paper-2)',
};

/**
 * A themed container. Hairline OR an ≤8px shadow, never both — brief §6's
 * "ghost card" rule is enforced here by simply never offering a shadow
 * prop. If a view needs elevation, use level 1/2, not a shadow.
 */
export function Surface({
  level = 1,
  bordered = true,
  radius = 'card',
  padding,
  children,
  style,
  className,
  as: Tag = 'div',
}: Props) {
  return (
    <Tag
      className={className}
      style={{
        backgroundColor: LEVEL_VAR[level],
        border: bordered ? '1px solid var(--hairline)' : undefined,
        borderRadius:
          radius === 'none' ? undefined : `var(--radius-${radius})`,
        padding,
        ...style,
      }}
    >
      {children}
    </Tag>
  );
}
