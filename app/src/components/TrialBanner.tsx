import { Pressable, Text, View } from 'react-native';
import { useRouter } from 'expo-router';
import { useSubscription } from '@/hooks/useSubscription';
import { colors, radii, spacing, type } from '@/theme/colors';

/**
 * Subtle banner that surfaces when the user is on a trial or expired plan.
 * Non-blocking — designed to feel like a friendly note, not a sales pitch.
 *
 * Returns null if the user has paid, or in unknown/loading state.
 */
export function TrialBanner() {
  const router = useRouter();
  const { status } = useSubscription();

  if (status.state !== 'trialing' && status.state !== 'expired') {
    return null;
  }

  const daysLeft =
    status.state === 'trialing'
      ? Math.max(
          0,
          Math.ceil(
            (status.expiresAt.getTime() - Date.now()) / 86400_000,
          ),
        )
      : 0;

  const isExpired = status.state === 'expired' || daysLeft === 0;
  const isUrgent = daysLeft <= 2;

  return (
    <Pressable
      onPress={() => router.push('/paywall')}
      style={({ pressed }) => ({
        backgroundColor: isExpired
          ? colors.danger + '12'
          : isUrgent
          ? colors.stamp + '10'
          : colors.paperElevated,
        borderColor: isExpired
          ? colors.danger + '40'
          : isUrgent
          ? colors.stamp + '40'
          : colors.rule,
        borderWidth: 1,
        borderRadius: radii.lg,
        padding: spacing.md,
        flexDirection: 'row',
        alignItems: 'center',
        gap: spacing.md,
        opacity: pressed ? 0.7 : 1,
      })}
    >
      <View
        style={{
          width: 32,
          height: 32,
          borderRadius: 16,
          backgroundColor: isExpired
            ? colors.danger
            : isUrgent
            ? colors.stamp
            : colors.ink,
          alignItems: 'center',
          justifyContent: 'center',
        }}
      >
        <Text
          style={{
            color: colors.paper,
            fontSize: 14,
            fontWeight: '700',
            fontVariant: ['tabular-nums'],
          }}
        >
          {isExpired ? '!' : daysLeft}
        </Text>
      </View>
      <View style={{ flex: 1 }}>
        <Text
          style={{
            color: isExpired
              ? colors.danger
              : isUrgent
              ? colors.stamp
              : colors.ink,
            fontSize: 14,
            fontWeight: '600',
          }}
        >
          {isExpired
            ? 'Your trial has ended'
            : daysLeft === 1
            ? 'Last day of your free trial'
            : `${daysLeft} days left in your free trial`}
        </Text>
        <Text style={[type.bodySmall, { color: colors.inkSoft, marginTop: 2 }]}>
          {isExpired
            ? 'Subscribe to keep capturing and exporting receipts.'
            : 'Tap to subscribe and keep your shoebox open.'}
        </Text>
      </View>
      <Text style={{ color: colors.inkFaint, fontSize: 18 }}>›</Text>
    </Pressable>
  );
}
