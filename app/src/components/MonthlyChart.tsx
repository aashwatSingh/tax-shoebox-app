import { Text, View } from 'react-native';
import { colors, spacing, type } from '@/theme/colors';
import { formatMoney } from '@/lib/format';

type Props = {
  values: number[]; // 12-element array of cents per month
  height?: number;
};

const MONTH_LABELS = ['J', 'F', 'M', 'A', 'M', 'J', 'J', 'A', 'S', 'O', 'N', 'D'];

/**
 * 12-month bar chart. Pure View-based; no SVG dependency. Designed for the
 * dashboard's monthly-spending strip.
 *
 * The current month is highlighted with the stamp accent so the user can
 * quickly see "where am I trending vs other months".
 */
export function MonthlyChart({ values, height = 80 }: Props) {
  const max = Math.max(...values, 1); // avoid divide-by-zero
  const totalCents = values.reduce((s, v) => s + v, 0);
  const currentMonth = new Date().getMonth();

  return (
    <View>
      <View
        style={{
          flexDirection: 'row',
          justifyContent: 'space-between',
          alignItems: 'flex-end',
          height,
          gap: 4,
        }}
      >
        {values.map((v, i) => {
          const ratio = v / max;
          const isCurrent = i === currentMonth;
          return (
            <View
              key={i}
              style={{
                flex: 1,
                alignItems: 'center',
                justifyContent: 'flex-end',
                height: '100%',
              }}
            >
              <View
                style={{
                  width: '100%',
                  height: Math.max(2, ratio * height),
                  backgroundColor: isCurrent ? colors.stamp : colors.ink,
                  opacity: v === 0 ? 0.15 : isCurrent ? 0.9 : 0.6,
                  borderRadius: 2,
                }}
              />
            </View>
          );
        })}
      </View>
      <View
        style={{
          flexDirection: 'row',
          justifyContent: 'space-between',
          marginTop: spacing.xs,
          gap: 4,
        }}
      >
        {MONTH_LABELS.map((m, i) => (
          <View
            key={i}
            style={{ flex: 1, alignItems: 'center' }}
          >
            <Text
              style={{
                color: i === currentMonth ? colors.stamp : colors.inkFaint,
                fontSize: 9,
                fontWeight: '600',
                letterSpacing: 0.5,
              }}
            >
              {m}
            </Text>
          </View>
        ))}
      </View>
      <View
        style={{
          flexDirection: 'row',
          justifyContent: 'space-between',
          marginTop: spacing.sm,
          paddingTop: spacing.sm,
          borderTopWidth: 1,
          borderTopColor: colors.rule,
        }}
      >
        <Text style={[type.bodySmall, { color: colors.inkFaint }]}>
          12-month total
        </Text>
        <Text
          style={{
            color: colors.ink,
            fontSize: 13,
            fontWeight: '600',
            fontVariant: ['tabular-nums'],
          }}
        >
          {formatMoney(totalCents)}
        </Text>
      </View>
    </View>
  );
}
