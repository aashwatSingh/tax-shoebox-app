// =========================================================================
// Background location tracking
// =========================================================================
// Wraps expo-location's background task API to feed GPS samples into the
// trip detector. State lives in AsyncStorage so it survives the app being
// suspended/killed by iOS — when the OS wakes us back up, we resume the
// detector where it left off.
//
// IMPORTANT: This code path is the highest-risk part of the app. iOS will
// fight you on background execution. Things to verify on a real device:
//   - The "always" permission was granted (not just "when in use")
//   - Trips don't fire when riding as a passenger (you'll need a passenger
//     toggle or smarter heuristics — out of scope for v1)
//   - Trips correctly resume after the OS suspends the app
//   - Battery drain is acceptable (target <5%/day for typical usage)
// =========================================================================

import * as Location from 'expo-location';
import * as TaskManager from 'expo-task-manager';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { supabase } from './supabase';
import {
  DetectorState,
  GpsSample,
  Trip,
  makeInitialState,
  step,
} from './mileageDetector';
import { saveTrip } from './mileage';

const TASK_NAME = 'taxshoebox-mileage-tracking';
const STATE_KEY = 'mileage_detector_state_v1';
const UNSAVED_TRIPS_KEY = 'mileage_unsaved_trips_v1';

// -------------------------------------------------------------------------
// State persistence
// -------------------------------------------------------------------------

async function loadState(): Promise<DetectorState> {
  try {
    const raw = await AsyncStorage.getItem(STATE_KEY);
    if (!raw) return makeInitialState();
    return JSON.parse(raw) as DetectorState;
  } catch {
    return makeInitialState();
  }
}

async function saveState(state: DetectorState): Promise<void> {
  try {
    await AsyncStorage.setItem(STATE_KEY, JSON.stringify(state));
  } catch (e) {
    console.warn('Failed to persist detector state:', e);
  }
}

async function loadUnsavedTrips(): Promise<Trip[]> {
  try {
    const raw = await AsyncStorage.getItem(UNSAVED_TRIPS_KEY);
    if (!raw) return [];
    const trips = JSON.parse(raw) as Trip[];
    for (const t of trips) {
      t.startedAt = new Date(t.startedAt);
      t.endedAt = new Date(t.endedAt);
    }
    return trips;
  } catch {
    return [];
  }
}

async function saveUnsavedTrips(trips: Trip[]): Promise<void> {
  try {
    await AsyncStorage.setItem(UNSAVED_TRIPS_KEY, JSON.stringify(trips));
  } catch (e) {
    console.warn('Failed to persist unsaved trips:', e);
  }
}

// -------------------------------------------------------------------------
// Background task definition
// -------------------------------------------------------------------------

// Define the task at module load so it's registered before we ever try to
// start it. expo-location requires this.
TaskManager.defineTask(TASK_NAME, async ({ data, error }) => {
  if (error) {
    console.warn('Mileage task error:', error);
    return;
  }
  if (!data) return;

  const { locations } = data as { locations: Location.LocationObject[] };
  if (!locations || locations.length === 0) return;

  // Look up the user once for this batch (might be empty if user signed out
  // but the task fired one more time — gracefully no-op)
  const {
    data: { session },
  } = await supabase.auth.getSession();
  if (!session) return;
  const userId = session.user.id;

  let state = await loadState();
  let unsavedTrips = await loadUnsavedTrips();

  for (const loc of locations) {
    const sample: GpsSample = {
      latitude: loc.coords.latitude,
      longitude: loc.coords.longitude,
      speed: loc.coords.speed,
      accuracy: loc.coords.accuracy,
      timestamp: loc.timestamp,
    };

    const result = step(state, sample);
    state = result.state;

    if (result.emittedTrip) {
      unsavedTrips.push(result.emittedTrip);
    }
  }

  if (unsavedTrips.length > 0) {
    const remainingUnsaved = [];
    for (const trip of unsavedTrips) {
      try {
        await saveTrip({ userId, trip });
      } catch (e) {
        console.warn('Failed to save trip:', e);
        remainingUnsaved.push(trip);
      }
    }
    unsavedTrips = remainingUnsaved;
  }

  await saveUnsavedTrips(unsavedTrips);
  await saveState(state);
});

// -------------------------------------------------------------------------
// Public API: start / stop / status
// -------------------------------------------------------------------------

export async function isMileageTrackingEnabled(): Promise<boolean> {
  return await Location.hasStartedLocationUpdatesAsync(TASK_NAME);
}

/**
 * Request permissions and start tracking. Returns true if successful.
 *
 * iOS requires a two-step permission dance: foreground first, then
 * background. The user can grant foreground but deny background — we
 * surface that as a partial failure so the UI can explain.
 */
export async function startMileageTracking(): Promise<{
  ok: boolean;
  reason?: 'foreground_denied' | 'background_denied' | 'error';
}> {
  try {
    const fg = await Location.requestForegroundPermissionsAsync();
    if (!fg.granted) return { ok: false, reason: 'foreground_denied' };

    const bg = await Location.requestBackgroundPermissionsAsync();
    if (!bg.granted) return { ok: false, reason: 'background_denied' };

    const already = await isMileageTrackingEnabled();
    if (already) return { ok: true };

    await Location.startLocationUpdatesAsync(TASK_NAME, {
      accuracy: Location.Accuracy.Balanced,
      // 50 meters between forced updates - this conserves battery
      // significantly vs. time-based updates on highways
      distanceInterval: 50,
      // Backstop in case distanceInterval doesn't fire (parking lot, slow traffic)
      timeInterval: 30_000,
      pausesUpdatesAutomatically: true,
      activityType: Location.ActivityType.AutomotiveNavigation,
      showsBackgroundLocationIndicator: false,
      foregroundService: undefined, // iOS-only, no Android service config in v1
      deferredUpdatesInterval: 30_000,
      deferredUpdatesDistance: 100,
    });

    return { ok: true };
  } catch (e) {
    console.warn('startMileageTracking failed:', e);
    return { ok: false, reason: 'error' };
  }
}

export async function stopMileageTracking(): Promise<void> {
  const enabled = await isMileageTrackingEnabled();
  if (!enabled) return;
  await Location.stopLocationUpdatesAsync(TASK_NAME);
}

/**
 * Discard any in-flight trip without saving (use when user wants a clean
 * slate, e.g. after debugging).
 */
export async function clearDetectorState(): Promise<void> {
  await AsyncStorage.removeItem(STATE_KEY);
}
