import { ReactNode } from 'react';
import { Pressable, Text, View } from 'react-native';
import { colors, radii, spacing, type } from '@/theme/colors';

type Props = {
  label: string;
  value?: string | null;
  placeholder?: string;
  onPress?: () => void;
  rightSlot?: ReactNode;
};

/**
 * A tappable form row used for date, category, and other "drill-down"
 * fields where the value is set via a separate picker screen.
 */
export function FieldRow({ label, value, placeholder, onPress, rightSlot }: Props) {
  const isEmpty = !value;

  return (
    <View>
      <Text style={[type.label, { color: colors.inkSoft, marginBottom: spacing.xs }]}>
        {label}
      </Text>
      <Pressable
        onPress={onPress}
        disabled={!onPress}
        style={({ pressed }) => ({
          backgroundColor: colors.paperElevated,
          borderColor: colors.rule,
          borderWidth: 1,
          borderRadius: radii.md,
          paddingHorizontal: spacing.md,
          paddingVertical: spacing.md,
          flexDirection: 'row',
          alignItems: 'center',
          justifyContent: 'space-between',
          opacity: pressed ? 0.7 : 1,
          minHeight: 50,
        })}
      >
        <Text
          style={{
            color: isEmpty ? colors.inkFaint : colors.ink,
            fontSize: 16,
            flex: 1,
          }}
          numberOfLines={1}
        >
          {value || placeholder || 'Tap to set'}
        </Text>
        {rightSlot ?? (
          onPress ? (
            <Text style={{ color: colors.inkFaint, fontSize: 18 }}>›</Text>
          ) : null
        )}
      </Pressable>
    </View>
  );
}
