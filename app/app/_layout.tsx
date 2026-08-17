import { Stack, useRouter, useSegments } from 'expo-router';
import { useEffect, useState } from 'react';
import { ActivityIndicator, View } from 'react-native';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { StatusBar } from 'expo-status-bar';
import { AuthProvider, useAuth } from '@/hooks/useAuth';
import { useNotifications } from '@/hooks/useNotifications';
import { isOnboardingComplete } from '@/lib/onboarding';
import { colors } from '@/theme/colors';

// Side-effect import: registers the mileage background task with iOS.
// Must happen at module load, BEFORE any code tries to start tracking.
import '@/lib/locationTracking';

function RouteGate() {
  const { session, loading } = useAuth();
  const segments = useSegments();
  const router = useRouter();
  const [onboardingState, setOnboardingState] = useState<
    'unknown' | 'pending' | 'done'
  >('unknown');

  // Set up push notifications + nudges for the signed-in user
  useNotifications();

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
      </AuthProvider>
    </GestureHandlerRootView>
  );
}
