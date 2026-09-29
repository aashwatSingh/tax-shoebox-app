import { InputHTMLAttributes, useId } from 'react';
import { Text } from './Text';
import { Stack } from './Layout';

type Props = Omit<InputHTMLAttributes<HTMLInputElement>, 'className'> & {
  label: string;
  helper?: string;
  error?: string;
};

export function Field({ label, helper, error, id, ...rest }: Props) {
  const generatedId = useId();
  const fieldId = id ?? generatedId;
  const helperId = helper ? `${fieldId}-helper` : undefined;
  const errorId = error ? `${fieldId}-error` : undefined;

  return (
    <Stack gap={2}>
      <label htmlFor={fieldId}>
        <Text variant="caption" color="muted" as="span">
          {label}
        </Text>
      </label>
      <input
        {...rest}
        id={fieldId}
        className="ts-input"
        aria-invalid={!!error}
        aria-describedby={[helperId, errorId].filter(Boolean).join(' ') || undefined}
      />
      {error ? (
        <Text variant="small" color="negative" id={errorId}>
          {error}
        </Text>
      ) : helper ? (
        <Text variant="small" color="faint" id={helperId}>
          {helper}
        </Text>
      ) : null}
    </Stack>
  );
}
