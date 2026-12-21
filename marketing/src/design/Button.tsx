import { ButtonHTMLAttributes, ReactNode } from 'react';

export type ButtonVariant = 'primary' | 'secondary' | 'plain' | 'destructive' | 'deep';
export type ButtonSize = 'sm' | 'md' | 'lg';

type Props = Omit<ButtonHTMLAttributes<HTMLButtonElement>, 'className'> & {
  variant?: ButtonVariant;
  size?: ButtonSize;
  loading?: boolean;
  fullWidth?: boolean;
  leftIcon?: ReactNode;
  rightIcon?: ReactNode;
  children: ReactNode;
};

const HEIGHT: Record<ButtonSize, number> = { sm: 36, md: 44, lg: 52 };
const PAD_X: Record<ButtonSize, string> = { sm: 'var(--s-4)', md: 'var(--s-5)', lg: 'var(--s-6)' };
const FONT: Record<ButtonSize, string> = { sm: '0.6875rem', md: '0.75rem', lg: '0.8125rem' };

/**
 * One primary per view — that's a discipline call sites have to make, not
 * something this component enforces mechanically.
 */
export function Button({
  variant = 'secondary',
  size = 'md',
  loading = false,
  fullWidth = false,
  disabled,
  leftIcon,
  rightIcon,
  children,
  style,
  ...rest
}: Props) {
  const isDisabled = disabled || loading;

  return (
    <button
      {...rest}
      disabled={isDisabled}
      className={`ts-btn ts-btn-${variant}`}
      data-size={size}
      style={{
        height: HEIGHT[size],
        paddingLeft: PAD_X[size],
        paddingRight: PAD_X[size],
        fontSize: FONT[size],
        width: fullWidth ? '100%' : undefined,
        ...style,
      }}
    >
      {loading ? (
        <span className="ts-spinner" aria-hidden="true" />
      ) : (
        <>
          {leftIcon}
          <span>{children}</span>
          {rightIcon}
        </>
      )}
    </button>
  );
}
