import { CSSProperties, ReactNode } from 'react';

type Level = 0 | 1 | 2;

type Props = {
  level?: Level;
  bordered?: boolean;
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

/**
 * A themed container: a 1px line and flat fill, nothing else. There is
 * deliberately no shadow prop — elevation comes from the surface level
 * (bg → surface → bg-sunk).
 */
export function Surface({
  level = 1,
  bordered = true,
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
        padding,
        ...style,
      }}
    >
      {children}
    </Tag>
  );
}
