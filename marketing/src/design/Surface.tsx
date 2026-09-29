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
  0: 'var(--bg)',
  1: 'var(--surface)',
  2: 'var(--bg-sunk)',
};

const RADIUS_VAR = {
  input: 'var(--radius)',
  card: 'var(--radius-lg)',
} as const;

/**
 * A themed container: a 1px line and flat fill, nothing else. There is
 * deliberately no shadow prop — elevation comes from the surface level
 * (bg → surface → bg-sunk), the same way the portfolio's panels work.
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
        border: bordered ? '1px solid var(--line)' : undefined,
        borderRadius: radius === 'none' ? undefined : RADIUS_VAR[radius],
        padding,
        ...style,
      }}
    >
      {children}
    </Tag>
  );
}
