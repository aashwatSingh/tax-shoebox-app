import { Pressable, Text, View } from 'react-native';
import { colors, radii, spacing, type } from '@/theme/colors';

type Props = {
  year: number;
  onChange: (year: number) => void;
  /** How many years back to show (default 3) */
  yearsBack?: number;
};

/**
 * Compact year picker pills. Shows current year + N previous years.
 * Used on the dashboard and export screens.
 */
export function YearSelector({ year, onChange, yearsBack = 3 }: Props) {
  const currentYear = new Date().getFullYear();
  const years = Array.from({ length: yearsBack + 1 }, (_, i) => currentYear - i);

  return (
    <View
      style={{
        flexDirection: 'row',
        gap: spacing.xs,
      }}
    >
      {years.map((y) => {
        const active = y === year;
        return (
          <Pressable
            key={y}
            onPress={() => onChange(y)}
            style={({ pressed }) => ({
              paddingHorizontal: spacing.md,
              paddingVertical: spacing.xs + 2,
              borderRadius: radii.pill,
              backgroundColor: active ? colors.ink : 'transparent',
              borderWidth: 1,
              borderColor: active ? colors.ink : colors.rule,
              opacity: pressed ? 0.7 : 1,
            })}
          >
            <Text
              style={{
                color: active ? colors.paper : colors.inkSoft,
                fontSize: 13,
                fontWeight: '600',
                fontVariant: ['tabular-nums'],
              }}
            >
              {y}
            </Text>
          </Pressable>
        );
      })}
    </View>
  );
}
