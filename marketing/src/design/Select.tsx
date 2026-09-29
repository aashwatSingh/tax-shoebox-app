import { SelectHTMLAttributes, useId } from 'react';
import { Text } from './Text';
import { Stack } from './Layout';

type Option = { value: string; label: string };

type Props = Omit<SelectHTMLAttributes<HTMLSelectElement>, 'className'> & {
  label: string;
  options: Option[];
};

export function Select({ label, options, id, ...rest }: Props) {
  const generatedId = useId();
  const fieldId = id ?? generatedId;

  return (
    <Stack gap={2}>
      <label htmlFor={fieldId}>
        <Text variant="caption" color="muted" as="span">
          {label}
        </Text>
      </label>
      <div style={{ position: 'relative' }}>
        <select {...rest} id={fieldId} className="ts-input ts-select">
          {options.map((o) => (
            <option key={o.value} value={o.value}>
              {o.label}
            </option>
          ))}
        </select>
        <svg
          aria-hidden="true"
          width="12"
          height="8"
          viewBox="0 0 12 8"
          fill="none"
          style={{
            position: 'absolute',
            right: 'var(--s-4)',
            top: '50%',
            transform: 'translateY(-50%)',
            pointerEvents: 'none',
          }}
        >
          <path d="M1 1.5L6 6.5L11 1.5" stroke="var(--text-muted)" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      </div>
    </Stack>
  );
}
