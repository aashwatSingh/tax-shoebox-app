import { Text, View } from 'react-native';
import { colors, spacing } from '@/theme/colors';
import { formatMoney } from '@/lib/format';

type Props = {
  label: string;
  cents: number;
  hint?: string;
  emphasis?: 'normal' | 'subtotal' | 'total';
};

export function SummaryRow({ label, cents, hint, emphasis = 'normal' }: Props) {
  const isTotal = emphasis === 'total';
  const isSubtotal = emphasis === 'subtotal';

  return (
    <View
      style={{
        flexDirection: 'row',
        justifyContent: 'space-between',
        alignItems: 'baseline',
        paddingVertical: isTotal ? spacing.md : spacing.sm,
        borderTopWidth: isTotal ? 2 : isSubtotal ? 1 : 0,
        borderTopColor: isTotal ? colors.ink : colors.rule,
        marginTop: isTotal ? spacing.sm : isSubtotal ? spacing.xs : 0,
      }}
    >
      <View style={{ flex: 1 }}>
        <Text
          style={{
            color: isTotal ? colors.stamp : colors.inkSoft,
            fontSize: isTotal ? 14 : 13,
            fontWeight: isTotal ? '700' : isSubtotal ? '600' : '500',
            letterSpacing: isTotal ? 1 : 0,
            textTransform: isTotal ? 'uppercase' : 'none',
          }}
        >
          {label}
        </Text>
        {hint ? (
          <Text
            style={{
              color: colors.inkFaint,
              fontSize: 11,
              marginTop: 2,
            }}
          >
            {hint}
          </Text>
        ) : null}
      </View>
      <Text
        style={{
          color: isTotal ? colors.stamp : colors.ink,
          fontSize: isTotal ? 22 : 16,
          fontWeight: isTotal ? '700' : isSubtotal ? '600' : '500',
          fontVariant: ['tabular-nums'],
          fontFamily: isTotal ? 'Georgia' : undefined,
        }}
      >
        {formatMoney(cents)}
      </Text>
    </View>
  );
}
