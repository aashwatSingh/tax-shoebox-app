import { ReactNode } from 'react';
import { Text, View } from 'react-native';
import { colors, radii, spacing, type } from '@/theme/colors';

type Props = {
  title: string;
  description?: string;
  action?: ReactNode;
};

export function EmptyState({ title, description, action }: Props) {
  return (
    <View
      style={{
        backgroundColor: colors.paperElevated,
        borderWidth: 1,
        borderStyle: 'dashed',
        borderColor: colors.rule,
        borderRadius: radii.lg,
        padding: spacing.xl,
        alignItems: 'center',
        gap: spacing.md,
      }}
    >
      <Text
        style={[
          type.h2,
          { color: colors.ink, textAlign: 'center' },
        ]}
      >
        {title}
      </Text>
      {description ? (
        <Text
          style={[
            type.body,
            {
              color: colors.inkSoft,
              textAlign: 'center',
              maxWidth: 320,
            },
          ]}
        >
          {description}
        </Text>
      ) : null}
      {action}
    </View>
  );
}
