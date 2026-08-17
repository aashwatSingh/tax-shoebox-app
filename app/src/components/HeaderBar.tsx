import { ReactNode } from 'react';
import { Pressable, Text, View } from 'react-native';
import { useRouter } from 'expo-router';
import { colors, spacing, type } from '@/theme/colors';

type Props = {
  title: string;
  eyebrow?: string;
  back?: boolean;
  onBack?: () => void;
  rightSlot?: ReactNode;
};

/**
 * Lightweight top bar with a title, optional eyebrow label, optional back
 * button, and optional right-side action. Sits below the SafeAreaView.
 */
export function HeaderBar({ title, eyebrow, back, onBack, rightSlot }: Props) {
  const router = useRouter();

  const handleBack = () => {
    if (onBack) onBack();
    else if (router.canGoBack()) router.back();
  };

  return (
    <View
      style={{
        paddingHorizontal: spacing.lg,
        paddingTop: spacing.md,
        paddingBottom: spacing.md,
        flexDirection: 'row',
        alignItems: 'center',
      }}
    >
      {back ? (
        <Pressable
          onPress={handleBack}
          hitSlop={12}
          style={({ pressed }) => ({
            marginRight: spacing.md,
            opacity: pressed ? 0.5 : 1,
          })}
        >
          <Text style={{ color: colors.ink, fontSize: 24, lineHeight: 28 }}>
            ‹
          </Text>
        </Pressable>
      ) : null}
      <View style={{ flex: 1 }}>
        {eyebrow ? (
          <Text style={[type.label, { color: colors.stamp }]}>{eyebrow}</Text>
        ) : null}
        <Text
          style={[
            type.h1,
            { color: colors.ink, marginTop: eyebrow ? spacing.xs : 0 },
          ]}
        >
          {title}
        </Text>
      </View>
      {rightSlot ? <View>{rightSlot}</View> : null}
    </View>
  );
}
