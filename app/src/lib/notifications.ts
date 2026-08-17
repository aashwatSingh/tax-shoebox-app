// =========================================================================
// Notifications
// =========================================================================
// We use expo-notifications for two flows:
//
// 1. LOCAL nudges — scheduled on-device, no server needed:
//    - "You have 3 unclassified trips" (after 9am if any unclassified)
//    - "Don't forget today's receipts" (Sunday evening if no captures)
//    - "Trial ends in 2 days" (set after subscription state changes)
//
// 2. REMOTE pushes — registered token sent to Postgres for server-side
//    pushes later (e.g. "Your CPA report is ready", "1099 deadline approaching")
//
// V1 scope: just local nudges. Remote infra is set up but no scheduled
// server pushes yet. Adding them is a future supabase function call.
// =========================================================================

import * as Notifications from 'expo-notifications';
import * as Device from 'expo-device';
import { Platform } from 'react-native';
import { supabase } from './supabase';

// Default notification handler — show alert + play sound when app is open
Notifications.setNotificationHandler({
  handleNotification: async () => ({
    shouldShowAlert: true,
    shouldPlaySound: false,
    shouldSetBadge: true,
    shouldShowBanner: true,
    shouldShowList: true,
  }),
});

const NUDGE_IDS = {
  unclassifiedTrips: 'nudge:unclassified_trips',
  weeklyReceipts: 'nudge:weekly_receipts',
  trialEnding: 'nudge:trial_ending',
} as const;

/**
 * Request permission and register a remote push token. Idempotent — safe
 * to call on every app launch.
 *
 * Returns the Expo push token, or null if permissions denied / running
 * on a simulator.
 */
export async function registerForPushNotifications(): Promise<string | null> {
  if (!Device.isDevice) {
    // Simulators can't receive push tokens
    return null;
  }

  const { status: existing } = await Notifications.getPermissionsAsync();
  let status = existing;
  if (existing !== 'granted') {
    const { status: requested } =
      await Notifications.requestPermissionsAsync();
    status = requested;
  }

  if (status !== 'granted') return null;

  if (Platform.OS === 'android') {
    await Notifications.setNotificationChannelAsync('default', {
      name: 'default',
      importance: Notifications.AndroidImportance.DEFAULT,
      vibrationPattern: [0, 250, 250, 250],
    });
  }

  try {
    const tokenData = await Notifications.getExpoPushTokenAsync({
      projectId: process.env.EAS_PROJECT_ID,
    });
    const token = tokenData.data;

    // Persist on the user's profile so server pushes can find it later
    const {
      data: { session },
    } = await supabase.auth.getSession();
    if (session) {
      await supabase
        .from('profiles')
        .update({ push_token: token })
        .eq('id', session.user.id);
    }

    return token;
  } catch (e) {
    console.warn('Failed to get push token:', e);
    return null;
  }
}

/**
 * Schedule a "you have unclassified trips" nudge for tomorrow morning at 9am.
 * Cancels and reschedules if one is already pending.
 */
export async function scheduleUnclassifiedTripsNudge(
  count: number,
): Promise<void> {
  await Notifications.cancelScheduledNotificationAsync(
    NUDGE_IDS.unclassifiedTrips,
  ).catch(() => {});

  if (count === 0) return;

  const tomorrow9am = new Date();
  tomorrow9am.setDate(tomorrow9am.getDate() + 1);
  tomorrow9am.setHours(9, 0, 0, 0);

  await Notifications.scheduleNotificationAsync({
    identifier: NUDGE_IDS.unclassifiedTrips,
    content: {
      title: `${count} ${count === 1 ? 'trip' : 'trips'} to classify`,
      body: 'Tap to mark each one business or personal.',
      data: { route: '/(app)/(tabs)/mileage' },
    },
    trigger: {
      type: Notifications.SchedulableTriggerInputTypes.DATE,
      date: tomorrow9am,
    },
  });
}

/**
 * Schedule a weekly Sunday-evening "log this week's receipts" nudge.
 * Recurring — once set, it fires every Sunday at 7pm.
 */
export async function scheduleWeeklyReceiptsNudge(): Promise<void> {
  await Notifications.cancelScheduledNotificationAsync(
    NUDGE_IDS.weeklyReceipts,
  ).catch(() => {});

  await Notifications.scheduleNotificationAsync({
    identifier: NUDGE_IDS.weeklyReceipts,
    content: {
      title: 'How was this week?',
      body: 'Take a minute to capture any receipts you missed.',
      data: { route: '/(app)/(tabs)' },
    },
    trigger: {
      type: Notifications.SchedulableTriggerInputTypes.WEEKLY,
      weekday: 1, // Sunday in expo-notifications (1=Sun..7=Sat)
      hour: 19,
      minute: 0,
    },
  });
}

/**
 * Schedule a "trial ends in N days" nudge. Called whenever subscription
 * state changes via the useSubscription hook.
 */
export async function scheduleTrialEndingNudge(
  expiresAt: Date,
): Promise<void> {
  await Notifications.cancelScheduledNotificationAsync(
    NUDGE_IDS.trialEnding,
  ).catch(() => {});

  // Fire two days before the trial ends, at 10am local time
  const fireAt = new Date(expiresAt.getTime() - 2 * 86400_000);
  fireAt.setHours(10, 0, 0, 0);

  if (fireAt.getTime() < Date.now() + 60_000) return; // too late

  await Notifications.scheduleNotificationAsync({
    identifier: NUDGE_IDS.trialEnding,
    content: {
      title: 'Your free trial ends in 2 days',
      body: 'Subscribe to keep capturing and exporting.',
      data: { route: '/(app)/paywall' },
    },
    trigger: {
      type: Notifications.SchedulableTriggerInputTypes.DATE,
      date: fireAt,
    },
  });
}

/**
 * Cancel all scheduled local notifications. Called on sign-out.
 */
export async function cancelAllScheduled(): Promise<void> {
  await Notifications.cancelAllScheduledNotificationsAsync().catch(() => {});
}

/**
 * Disable all notifications and clear the persisted token. For users who
 * want a hard opt-out from Settings.
 */
export async function disableAllNotifications(): Promise<void> {
  await cancelAllScheduled();
  const {
    data: { session },
  } = await supabase.auth.getSession();
  if (session) {
    await supabase
      .from('profiles')
      .update({ push_token: null })
      .eq('id', session.user.id);
  }
}
