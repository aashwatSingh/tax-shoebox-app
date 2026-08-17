import { Alert, Pressable, ScrollView, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';
import { useAuth } from '@/hooks/useAuth';
import { useSubscription } from '@/hooks/useSubscription';
import { hasPro } from '@/lib/subscription';
import { signOut, deleteOwnAccount } from '@/lib/auth';
import { Button } from '@/components/Button';
import { HeaderBar } from '@/components/HeaderBar';
import { colors, radii, spacing, type } from '@/theme/colors';

export default function ProfileScreen() {
  const router = useRouter();
  const { user } = useAuth();
  const { status } = useSubscription();
  const isPro = hasPro(status);

  const handleSignOut = () => {
    Alert.alert('Sign out?', 'You can sign back in any time.', [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Sign out',
        style: 'destructive',
        onPress: async () => {
          try {
            await signOut();
          } catch (e: any) {
            Alert.alert('Sign out failed', e.message);
          }
        },
      },
    ]);
  };

  const handleDeleteAccount = () => {
    Alert.alert(
      'Delete account?',
      'This permanently deletes your account and all data — receipts, income, mileage trips, everything. This cannot be undone.',
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Delete',
          style: 'destructive',
          onPress: () => {
            Alert.alert(
              'Are you sure?',
              'Last chance — this cannot be reversed.',
              [
                { text: 'Cancel', style: 'cancel' },
                {
                  text: 'Delete my account',
                  style: 'destructive',
                  onPress: async () => {
                    try {
                      await deleteOwnAccount();
                    } catch (e: any) {
                      Alert.alert('Delete failed', e.message);
                    }
                  },
                },
              ],
            );
          },
        },
      ],
    );
  };

  const planLabel =
    status.state === 'trialing'
      ? 'Free Trial'
      : status.state === 'active'
      ? 'Pro'
      : status.state === 'expired'
      ? 'Expired — renew?'
      : status.state === 'free'
      ? 'Free'
      : '—';

  return (
    <SafeAreaView
      edges={['top']}
      style={{ flex: 1, backgroundColor: colors.paper }}
    >
      <HeaderBar eyebrow="ACCOUNT" title="Settings" />

      <ScrollView
        contentContainerStyle={{
          paddingHorizontal: spacing.lg,
          paddingBottom: spacing.xxl,
          gap: spacing.lg,
        }}
      >
        {/* Account card */}
        <Card>
          <Text style={[type.label, { color: colors.inkSoft }]}>SIGNED IN AS</Text>
          <Text
            style={[type.h2, { color: colors.ink, marginTop: spacing.xs }]}
            numberOfLines={1}
          >
            {user?.email ?? '—'}
          </Text>
          <Text
            style={[
              type.bodySmall,
              { color: colors.inkFaint, marginTop: spacing.xs },
            ]}
          >
            Member since{' '}
            {user?.created_at
              ? new Date(user.created_at).toLocaleDateString('en-US', {
                  month: 'long',
                  year: 'numeric',
                })
              : '—'}
          </Text>
        </Card>

        {/* Subscription card */}
        <Card>
          <View
            style={{
              flexDirection: 'row',
              justifyContent: 'space-between',
              alignItems: 'flex-start',
            }}
          >
            <View>
              <Text style={[type.label, { color: colors.inkSoft }]}>PLAN</Text>
              <Text
                style={[type.h2, { color: colors.ink, marginTop: spacing.xs }]}
              >
                {planLabel}
              </Text>
              {status.state === 'trialing' ? (
                <Text
                  style={[
                    type.bodySmall,
                    { color: colors.inkFaint, marginTop: spacing.xs },
                  ]}
                >
                  Trial ends{' '}
                  {status.expiresAt.toLocaleDateString('en-US', {
                    month: 'long',
                    day: 'numeric',
                  })}
                </Text>
              ) : status.state === 'active' && status.expiresAt ? (
                <Text
                  style={[
                    type.bodySmall,
                    { color: colors.inkFaint, marginTop: spacing.xs },
                  ]}
                >
                  Renews{' '}
                  {status.expiresAt.toLocaleDateString('en-US', {
                    month: 'long',
                    day: 'numeric',
                  })}
                </Text>
              ) : null}
            </View>
            {!isPro && (
              <Button
                label="Upgrade"
                size="sm"
                onPress={() => router.push('/paywall')}
              />
            )}
          </View>
        </Card>

        {/* Settings rows */}
        <View>
          <Text
            style={[
              type.label,
              {
                color: colors.inkSoft,
                marginBottom: spacing.sm,
                paddingHorizontal: spacing.xs,
              },
            ]}
          >
            MANAGE
          </Text>
          <Card padded={false}>
            <SettingsRow
              label="Business profile"
              hint="Filer status, vehicle, home office"
              onPress={() => router.push('/business-profile')}
            />
            <Divider />
            <SettingsRow
              label="Income"
              hint="1099s, invoices, cash"
              onPress={() => router.push('/income')}
            />
            <Divider />
            <SettingsRow
              label="Email forwarding"
              hint="Forward Amazon, Uber, etc. receipts in"
              onPress={() => router.push('/email-forwarding')}
            />
            <Divider />
            <SettingsRow
              label="Export"
              hint="Schedule C summary, full CSV"
              onPress={() => router.push('/export')}
            />
            <Divider />
            <SettingsRow
              label="Help & FAQ"
              hint="Common questions, contact support"
              onPress={() => router.push('/help')}
            />
          </Card>
        </View>

        <Button
          label="Sign out"
          variant="secondary"
          onPress={handleSignOut}
          fullWidth
        />

        <Pressable onPress={handleDeleteAccount} style={{ alignSelf: 'center' }}>
          <Text
            style={[
              type.bodySmall,
              { color: colors.danger, marginTop: spacing.sm },
            ]}
          >
            Delete account
          </Text>
        </Pressable>

        <Text
          style={{
            color: colors.inkFaint,
            fontSize: 11,
            textAlign: 'center',
            marginTop: spacing.md,
          }}
        >
          Tax Shoebox v0.1 · build 1
        </Text>
      </ScrollView>
    </SafeAreaView>
  );
}

function Card({
  children,
  padded = true,
}: {
  children: React.ReactNode;
  padded?: boolean;
}) {
  return (
    <View
      style={{
        backgroundColor: colors.paperElevated,
        borderColor: colors.rule,
        borderWidth: 1,
        borderRadius: radii.lg,
        padding: padded ? spacing.lg : 0,
        overflow: 'hidden',
      }}
    >
      {children}
    </View>
  );
}

function SettingsRow({
  label,
  hint,
  onPress,
}: {
  label: string;
  hint: string;
  onPress?: () => void;
}) {
  return (
    <Pressable
      onPress={onPress}
      disabled={!onPress}
      style={({ pressed }) => ({
        paddingVertical: spacing.md,
        paddingHorizontal: spacing.lg,
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'space-between',
        opacity: pressed ? 0.6 : 1,
      })}
    >
      <View style={{ flex: 1 }}>
        <Text style={{ color: colors.ink, fontSize: 16, fontWeight: '500' }}>
          {label}
        </Text>
        <Text style={[type.bodySmall, { color: colors.inkFaint, marginTop: 2 }]}>
          {hint}
        </Text>
      </View>
      {onPress ? (
        <Text style={{ color: colors.inkFaint, fontSize: 18 }}>›</Text>
      ) : null}
    </Pressable>
  );
}

function Divider() {
  return <View style={{ height: 1, backgroundColor: colors.rule }} />;
}
