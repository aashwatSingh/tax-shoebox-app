import { useEffect, useState } from 'react';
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
import * as AppleAuthentication from 'expo-apple-authentication';
import { Link } from 'expo-router';
import {
  isAppleSignInAvailable,
  signInWithApple,
  signInWithEmail,
} from '@/lib/auth';
import { colors, radii, spacing, type } from '@/theme/colors';

export default function SignInScreen() {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [appleAvailable, setAppleAvailable] = useState(false);

  useEffect(() => {
    isAppleSignInAvailable().then(setAppleAvailable);
  }, []);

  const handleEmail = async () => {
    if (!email || !password) {
      alert('Missing info', 'Please enter your email and password.');
      return;
    }
    try {
      setSubmitting(true);
      await signInWithEmail(email, password);
    } catch (e: any) {
      alert('Sign in failed', e.message ?? 'Please try again.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleApple = async () => {
    try {
      setSubmitting(true);
      await signInWithApple();
    } catch (e: any) {
      if (e.code === 'ERR_REQUEST_CANCELED') return;
      alert('Apple Sign In failed', e.message ?? 'Please try again.');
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
          {/* Wordmark block */}
          <View style={{ marginBottom: spacing.xxl }}>
            <Text style={[type.label, { color: colors.stamp }]}>
              ESTABLISHED 2026
            </Text>
            <Text
              style={[
                type.display,
                { color: colors.ink, marginTop: spacing.sm },
              ]}
            >
              Tax Shoebox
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
              style={[
                type.body,
                { color: colors.inkSoft, marginTop: spacing.md },
              ]}
            >
              The careful way to keep your receipts.
            </Text>
          </View>

          {/* Email form */}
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
                style={{
                  marginTop: spacing.xs,
                  paddingVertical: spacing.md,
                  paddingHorizontal: spacing.md,
                  backgroundColor: colors.paperElevated,
                  borderWidth: 1,
                  borderColor: colors.rule,
                  borderRadius: radii.md,
                  color: colors.ink,
                  fontSize: 16,
                }}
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
                autoComplete="password"
                textContentType="password"
                placeholder="••••••••"
                placeholderTextColor={colors.inkFaint}
                style={{
                  marginTop: spacing.xs,
                  paddingVertical: spacing.md,
                  paddingHorizontal: spacing.md,
                  backgroundColor: colors.paperElevated,
                  borderWidth: 1,
                  borderColor: colors.rule,
                  borderRadius: radii.md,
                  color: colors.ink,
                  fontSize: 16,
                }}
              />
            </View>

            <Pressable
              onPress={handleEmail}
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
                  Sign in
                </Text>
              )}
            </Pressable>
          </View>

          {/* Divider */}
          <View
            style={{
              flexDirection: 'row',
              alignItems: 'center',
              marginVertical: spacing.xl,
            }}
          >
            <View style={{ flex: 1, height: 1, backgroundColor: colors.rule }} />
            <Text
              style={[
                type.label,
                { color: colors.inkFaint, paddingHorizontal: spacing.md },
              ]}
            >
              or
            </Text>
            <View style={{ flex: 1, height: 1, backgroundColor: colors.rule }} />
          </View>

          {/* Apple */}
          {appleAvailable && (
            <AppleAuthentication.AppleAuthenticationButton
              buttonType={
                AppleAuthentication.AppleAuthenticationButtonType.SIGN_IN
              }
              buttonStyle={
                AppleAuthentication.AppleAuthenticationButtonStyle.BLACK
              }
              cornerRadius={radii.md}
              style={{ height: 52, width: '100%' }}
              onPress={handleApple}
            />
          )}

          <View style={{ flex: 1 }} />

          <Link href="/(auth)/sign-up" asChild>
            <Pressable style={{ alignItems: 'center', marginTop: spacing.xl }}>
              <Text style={[type.body, { color: colors.inkSoft }]}>
                New here?{' '}
                <Text style={{ color: colors.stamp, fontWeight: '600' }}>
                  Create an account
                </Text>
              </Text>
            </Pressable>
          </Link>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}
