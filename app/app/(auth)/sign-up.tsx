import { useState } from 'react';
import {
  ActivityIndicator,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  Text,
  TextInput,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { alert } from '@/lib/alert';
import { Link, useRouter } from 'expo-router';
import { signUpWithEmail } from '@/lib/auth';
import { colors, radii, spacing, type } from '@/theme/colors';

export default function SignUpScreen() {
  const router = useRouter();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const handleSubmit = async () => {
    if (!email || !password) {
      alert('Missing info', 'Please enter your email and password.');
      return;
    }
    if (password.length < 8) {
      alert('Password too short', 'Use at least 8 characters.');
      return;
    }
    try {
      setSubmitting(true);
      const { session } = await signUpWithEmail(email, password);
      if (!session) {
        // Email confirmation required - tell the user
        alert(
          'Check your email',
          "We sent you a confirmation link. Tap it, then sign in.",
          [{ text: 'OK', onPress: () => router.replace('/(auth)/sign-in') }]
        );
      }
    } catch (e: any) {
      alert('Sign up failed', e.message ?? 'Please try again.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: colors.paper }}>
      <KeyboardAvoidingView
        style={{ flex: 1 }}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      >
        <ScrollView
          contentContainerStyle={{
            flexGrow: 1,
            paddingHorizontal: spacing.lg,
            paddingTop: spacing.xxl,
            paddingBottom: spacing.xl,
          }}
          keyboardShouldPersistTaps="handled"
        >
          <View style={{ marginBottom: spacing.xl }}>
            <Text style={[type.label, { color: colors.stamp }]}>
              CREATE ACCOUNT
            </Text>
            <Text
              style={[type.display, { color: colors.ink, marginTop: spacing.sm }]}
            >
              Open a shoebox.
            </Text>
            <View
              style={{
                height: 2,
                width: 48,
                backgroundColor: colors.ink,
                marginTop: spacing.md,
              }}
            />
            <Text
              style={[type.body, { color: colors.inkSoft, marginTop: spacing.md }]}
            >
              Free for 7 days. No card needed.
            </Text>
          </View>

          <View style={{ gap: spacing.md }}>
            <View>
              <Text style={[type.label, { color: colors.inkSoft }]}>Email</Text>
              <TextInput
                value={email}
                onChangeText={setEmail}
                autoCapitalize="none"
                autoComplete="email"
                keyboardType="email-address"
                textContentType="emailAddress"
                placeholder="you@work.email"
                placeholderTextColor={colors.inkFaint}
                style={inputStyle}
              />
            </View>

            <View>
              <Text style={[type.label, { color: colors.inkSoft }]}>
                Password
              </Text>
              <TextInput
                value={password}
                onChangeText={setPassword}
                secureTextEntry
                autoComplete="password-new"
                textContentType="newPassword"
                placeholder="At least 8 characters"
                placeholderTextColor={colors.inkFaint}
                style={inputStyle}
              />
            </View>

            <Pressable
              onPress={handleSubmit}
              disabled={submitting}
              style={({ pressed }) => ({
                marginTop: spacing.sm,
                paddingVertical: spacing.md,
                backgroundColor: colors.ink,
                borderRadius: radii.md,
                alignItems: 'center',
                opacity: pressed || submitting ? 0.8 : 1,
              })}
            >
              {submitting ? (
                <ActivityIndicator color={colors.paper} />
              ) : (
                <Text
                  style={{ color: colors.paper, fontSize: 16, fontWeight: '600' }}
                >
                  Create account
                </Text>
              )}
            </Pressable>
          </View>

          <View style={{ flex: 1 }} />

          <Link href="/(auth)/sign-in" asChild>
            <Pressable style={{ alignItems: 'center', marginTop: spacing.xl }}>
              <Text style={[type.body, { color: colors.inkSoft }]}>
                Already a member?{' '}
                <Text style={{ color: colors.stamp, fontWeight: '600' }}>
                  Sign in
                </Text>
              </Text>
            </Pressable>
          </Link>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const inputStyle = {
  marginTop: spacing.xs,
  paddingVertical: spacing.md,
  paddingHorizontal: spacing.md,
  backgroundColor: colors.paperElevated,
  borderWidth: 1,
  borderColor: colors.rule,
  borderRadius: radii.md,
  color: colors.ink,
  fontSize: 16,
} as const;
