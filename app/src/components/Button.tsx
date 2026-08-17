import {
  ActivityIndicator,
  Pressable,
  PressableProps,
  StyleProp,
  Text,
  View,
  ViewStyle,
} from 'react-native';
import { colors, radii, spacing } from '@/theme/colors';

type Variant = 'primary' | 'secondary' | 'ghost' | 'danger';
type Size = 'sm' | 'md' | 'lg';

type Props = Omit<PressableProps, 'style' | 'children'> & {
  label: string;
  variant?: Variant;
  size?: Size;
  loading?: boolean;
  leftIcon?: React.ReactNode;
  rightIcon?: React.ReactNode;
  fullWidth?: boolean;
  style?: StyleProp<ViewStyle>;
};

const heights: Record<Size, number> = { sm: 36, md: 48, lg: 56 };
const paddings: Record<Size, number> = {
  sm: spacing.md,
  md: spacing.lg,
  lg: spacing.lg,
};
const fontSizes: Record<Size, number> = { sm: 14, md: 16, lg: 17 };

export function Button({
  label,
  variant = 'primary',
  size = 'md',
  loading,
  disabled,
  leftIcon,
  rightIcon,
  fullWidth,
  style,
  ...rest
}: Props) {
  const isDisabled = disabled || loading;

  const palette = (() => {
    switch (variant) {
      case 'primary':
        return { bg: colors.ink, fg: colors.paper, border: 'transparent' };
      case 'secondary':
        return { bg: colors.paperElevated, fg: colors.ink, border: colors.rule };
      case 'ghost':
        return { bg: 'transparent', fg: colors.ink, border: 'transparent' };
      case 'danger':
        return { bg: colors.danger, fg: colors.paper, border: 'transparent' };
    }
  })();

  return (
    <Pressable
      {...rest}
      disabled={isDisabled}
      style={({ pressed }) => [
        {
          height: heights[size],
          paddingHorizontal: paddings[size],
          backgroundColor: palette.bg,
          borderColor: palette.border,
          borderWidth: variant === 'secondary' ? 1 : 0,
          borderRadius: radii.md,
          alignItems: 'center',
          justifyContent: 'center',
          flexDirection: 'row',
          alignSelf: fullWidth ? 'stretch' : 'auto',
          opacity: isDisabled ? 0.5 : pressed ? 0.85 : 1,
          gap: spacing.sm,
        },
        style,
      ]}
    >
      {loading ? (
        <ActivityIndicator color={palette.fg} />
      ) : (
        <>
          {leftIcon ? <View>{leftIcon}</View> : null}
          <Text
            style={{
              color: palette.fg,
              fontSize: fontSizes[size],
              fontWeight: '600',
              letterSpacing: -0.1,
            }}
          >
            {label}
          </Text>
          {rightIcon ? <View>{rightIcon}</View> : null}
        </>
      )}
    </Pressable>
  );
}
