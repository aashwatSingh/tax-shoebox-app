import { ReactNode } from 'react';
import { Text } from './Text';
import { Stack } from './Layout';

type Props = {
  title: string;
  body: string;
  action?: ReactNode;
};

/**
 * Every list gets one, each written specifically for that list — no
 * illustrations (brief §7: hand-drawn SVG reads as amateurish, not
 * charming). Type and space only.
 */
export function EmptyState({ title, body, action }: Props) {
  return (
    <Stack
      gap={3}
      align="center"
      style={{
        textAlign: 'center',
        padding: 'var(--s-9) var(--s-5)',
        maxWidth: 360,
        marginInline: 'auto',
      }}
    >
      <Text variant="h3" as="p">
        {title}
      </Text>
      <Text variant="body" color="muted">
        {body}
      </Text>
      {action && <div style={{ marginTop: 'var(--s-3)' }}>{action}</div>}
    </Stack>
  );
}
