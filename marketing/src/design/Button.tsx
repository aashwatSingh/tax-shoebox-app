import { ButtonHTMLAttributes, ReactNode } from 'react';

export type ButtonVariant = 'primary' | 'secondary' | 'plain' | 'destructive' | 'leaf' | 'leaf-quiet';

type Props = Omit<ButtonHTMLAttributes<HTMLButtonElement>, 'className'> & {
  variant?: ButtonVariant;
  size?: 'sm' | 'md' | 'lg';
  loading?: boolean;
  leftIcon?: ReactNode;
  children: ReactNode;
};

/**
 * One primary per view — that's a discipline call sites have to make, not
 * something this component enforces mechanically.
 */
export function Button({
  variant = 'secondary',
  size = 'md',
  loading = false,
  disabled,
  leftIcon,
  children,
  ...rest
}: Props) {
  return (
    <button {...rest} disabled={disabled || loading} className={`ts-btn ts-btn-${variant}`} data-size={size}>
      {loading ? (
        <span className="ts-spinner" aria-hidden="true" />
      ) : (
        <>
          {leftIcon}
          <span>{children}</span>
        </>
      )}
    </button>
  );
}
