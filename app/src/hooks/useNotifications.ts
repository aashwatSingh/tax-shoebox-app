import { useEffect, useRef } from 'react';
import * as Notifications from 'expo-notifications';
import { useRouter } from 'expo-router';
import {
  registerForPushNotifications,
  scheduleWeeklyReceiptsNudge,
  scheduleUnclassifiedTripsNudge,
  scheduleTrialEndingNudge,
} from '@/lib/notifications';
import { listTrips } from '@/lib/mileage';
import { useAuth } from './useAuth';
import { useSubscription } from './useSubscription';

/**
 * Coordinates push notification setup once the user is signed in.
 *
 * On mount with an authenticated user:
 *   1. Registers for remote pushes (best-effort)
 *   2. Schedules the weekly receipts nudge (idempotent)
 *   3. Schedules an unclassified-trips nudge if there are pending trips
 *   4. Schedules a trial-ending nudge if applicable
 *   5. Listens for notification taps and routes to the right screen
 */
export function useNotifications() {
  const { user } = useAuth();
  const { status: subStatus } = useSubscription();
  const router = useRouter();
  const responseListener = useRef<Notifications.EventSubscription | null>(null);

  // Register + schedule on user change
  useEffect(() => {
    if (!user) return;
    let cancelled = false;

    (async () => {
      await registerForPushNotifications();
      if (cancelled) return;

      await scheduleWeeklyReceiptsNudge();

      try {
        const unclassified = await listTrips({
          unclassifiedOnly: true,
          limit: 100,
        });
        if (!cancelled) {
          await scheduleUnclassifiedTripsNudge(unclassified.length);
        }
      } catch (e) {
        console.warn('Failed to schedule trips nudge:', e);
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [user]);

  // Re-schedule trial nudge when subscription state changes
  useEffect(() => {
    if (subStatus.state === 'trialing') {
      scheduleTrialEndingNudge(subStatus.expiresAt).catch(() => {});
    }
  }, [subStatus]);

  // Tap handler — route the user to the relevant screen
  useEffect(() => {
    responseListener.current =
      Notifications.addNotificationResponseReceivedListener((response) => {
        const data = response.notification.request.content.data as {
          route?: string;
        };
        if (data?.route) {
          // The route is a deep link path
          // eslint-disable-next-line @typescript-eslint/no-explicit-any
          router.push(data.route as any);
        }
      });

    return () => {
      responseListener.current?.remove();
    };
  }, [router]);
}
