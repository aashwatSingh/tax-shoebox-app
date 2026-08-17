import { Stack } from 'expo-router';
import { colors } from '@/theme/colors';

export default function AppLayout() {
  return (
    <Stack
      screenOptions={{
        headerShown: false,
        contentStyle: { backgroundColor: colors.paper },
      }}
    >
      <Stack.Screen name="(tabs)" options={{ animation: 'none' }} />
      <Stack.Screen
        name="onboarding/index"
        options={{
          animation: 'fade',
          gestureEnabled: false,
        }}
      />
      <Stack.Screen
        name="capture"
        options={{
          presentation: 'fullScreenModal',
          animation: 'slide_from_bottom',
        }}
      />
      <Stack.Screen
        name="receipt/[id]"
        options={{ animation: 'slide_from_right' }}
      />
      <Stack.Screen
        name="category-picker"
        options={{
          presentation: 'modal',
          animation: 'slide_from_bottom',
        }}
      />
      <Stack.Screen
        name="income/index"
        options={{ animation: 'slide_from_right' }}
      />
      <Stack.Screen
        name="income/new"
        options={{
          presentation: 'modal',
          animation: 'slide_from_bottom',
        }}
      />
      <Stack.Screen
        name="income/[id]"
        options={{ animation: 'slide_from_right' }}
      />
      <Stack.Screen
        name="export"
        options={{ animation: 'slide_from_right' }}
      />
      <Stack.Screen
        name="paywall"
        options={{
          presentation: 'fullScreenModal',
          animation: 'slide_from_bottom',
        }}
      />
      <Stack.Screen
        name="email-forwarding"
        options={{ animation: 'slide_from_right' }}
      />
      <Stack.Screen
        name="business-profile"
        options={{ animation: 'slide_from_right' }}
      />
      <Stack.Screen
        name="help"
        options={{ animation: 'slide_from_right' }}
      />
      <Stack.Screen
        name="trip/[id]"
        options={{ animation: 'slide_from_right' }}
      />
    </Stack>
  );
}
