import { Text, View } from 'react-native';
import { OcrStatus } from '@/types/db';
import { colors, radii, spacing } from '@/theme/colors';

type Props = {
  status: OcrStatus;
  small?: boolean;
};

const config: Record<
  OcrStatus,
  { label: string; bg: string; fg: string; border: string }
> = {
  pending: {
    label: 'Queued',
    bg: 'transparent',
    fg: colors.inkSoft,
    border: colors.rule,
  },
  processing: {
    label: 'Reading…',
    bg: colors.warning + '20',
    fg: colors.warning,
    border: colors.warning + '40',
  },
  done: {
    label: 'Filed',
    bg: colors.success + '15',
    fg: colors.success,
    border: colors.success + '30',
  },
  failed: {
    label: 'Failed',
    bg: colors.danger + '15',
    fg: colors.danger,
    border: colors.danger + '30',
  },
  manual: {
    label: 'Manual',
    bg: 'transparent',
    fg: colors.inkSoft,
    border: colors.rule,
  },
};

export function StatusBadge({ status, small }: Props) {
  const c = config[status];
  return (
    <View
      style={{
        paddingHorizontal: small ? spacing.sm : spacing.md,
        paddingVertical: small ? 2 : 4,
        backgroundColor: c.bg,
        borderColor: c.border,
        borderWidth: 1,
        borderRadius: radii.pill,
        alignSelf: 'flex-start',
      }}
    >
      <Text
        style={{
          color: c.fg,
          fontSize: small ? 10 : 11,
          fontWeight: '600',
          letterSpacing: 0.8,
          textTransform: 'uppercase',
        }}
      >
        {c.label}
      </Text>
    </View>
  );
}
