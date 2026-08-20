import { Stack, useRouter, useSegments } from 'expo-router';
import { useEffect, useState } from 'react';
import { ActivityIndicator, View } from 'react-native';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { StatusBar } from 'expo-status-bar';
import { AuthProvider, useAuth } from '@/hooks/useAuth';
import { isOnboardingComplete } from '@/lib/onboarding';
import { AlertHost } from '@/lib/alert';
import { colors } from '@/theme/colors';

// Mileage tracking is cut for v1 (see (tabs)/mileage.tsx) — the background
// task in @/lib/locationTracking is intentionally never imported/registered.

function RouteGate() {
  const { session, loading } = useAuth();
  const segments = useSegments();
  const router = useRouter();
  const [onboardingState, setOnboardingState] = useState<
    'unknown' | 'pending' | 'done'
  >('unknown');

  // Check onboarding flag whenever the user changes
  useEffect(() => {
    if (!session) {
      setOnboardingState('unknown');
      return;
    }
    isOnboardingComplete().then((done) =>
      setOnboardingState(done ? 'done' : 'pending'),
    );
  }, [session]);

  useEffect(() => {
    if (loading) return;
    if (session && onboardingState === 'unknown') return;

    const inAuthGroup = segments[0] === '(auth)';
    const inOnboarding =
      segments[0] === '(app)' && segments[1] === 'onboarding';

    if (!session && !inAuthGroup) {
      router.replace('/(auth)');
    } else if (session && inAuthGroup) {
      // Just signed in — onboarding decides where to go next
      if (onboardingState === 'pending') {
        router.replace('/(app)/onboarding');
      } else {
        router.replace('/(app)');
      }
    } else if (
      session &&
      onboardingState === 'pending' &&
      !inOnboarding &&
      !inAuthGroup
    ) {
      router.replace('/(app)/onboarding');
    }
  }, [session, loading, segments, onboardingState, router]);

  if (loading) {
    return (
      <View
        style={{
          flex: 1,
          alignItems: 'center',
          justifyContent: 'center',
          backgroundColor: colors.paper,
        }}
      >
        <ActivityIndicator color={colors.ink} />
      </View>
    );
  }

  return (
    <Stack
      screenOptions={{
        headerShown: false,
        contentStyle: { backgroundColor: colors.paper },
      }}
    />
  );
}

export default function RootLayout() {
  return (
    <GestureHandlerRootView style={{ flex: 1 }}>
      <AuthProvider>
        <StatusBar style="dark" />
        <RouteGate />
        <AlertHost />
      </AuthProvider>
    </GestureHandlerRootView>
  );
}
