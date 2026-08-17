// =========================================================================
// Mileage tracking — trip detection
// =========================================================================
// State machine that consumes a stream of GPS samples and emits Trip
// objects when a movement period ends. Pure logic with no Expo dependency
// so it's testable in isolation.
//
// IMPORTANT — TUNING REQUIRED:
// The thresholds below are reasonable starting points based on common
// patterns but they MUST be validated with real driving. Common failure
// modes to watch for during testing:
//   - GPS jitter while sitting at a red light → false trip ends
//   - Riding as a passenger in a car → unwanted trip starts
//   - Walking briefly between buildings → mistaken for short driving
//   - Driving in tunnels / parking garages → GPS gaps mistaken for stops
//
// The DETECTION_CONFIG record is the single tuning surface. Adjust there
// before adding more state-machine complexity.
// =========================================================================

export type GpsSample = {
  latitude: number;
  longitude: number;
  /** meters/second from the OS (already smoothed) */
  speed: number | null;
  /** ±meters per OS */
  accuracy: number | null;
  timestamp: number; // ms epoch
};

export type DetectionConfig = {
  /** Minimum sustained speed (m/s) to consider "in motion". 4 m/s ≈ 9 mph. */
  motionStartSpeedMps: number;
  /** Below this for `stopDurationMs`, consider trip ended. ~1.5 m/s ≈ 3.4 mph */
  motionStopSpeedMps: number;
  /** How long the speed must be below stop threshold to end a trip */
  stopDurationMs: number;
  /** Reject samples with worse accuracy than this (meters) */
  maxAccuracyMeters: number;
  /** Discard trips shorter than this distance (meters) — likely walking */
  minTripMeters: number;
  /** Discard trips shorter than this duration (ms) — likely GPS noise */
  minTripDurationMs: number;
};

export const DEFAULT_DETECTION_CONFIG: DetectionConfig = {
  motionStartSpeedMps: 4,        // ~9 mph
  motionStopSpeedMps: 1.5,        // ~3.4 mph
  stopDurationMs: 90_000,         // 90 seconds of slow/no movement = trip end
  maxAccuracyMeters: 50,          // toss anything jittier than ±50m
  minTripMeters: 800,             // half a mile minimum
  minTripDurationMs: 60_000,      // one minute minimum
};

export type DetectorState = {
  status: 'idle' | 'in_trip' | 'stopping';
  /** Samples in the current trip */
  samples: GpsSample[];
  /** Timestamp when current "stopping" period started (null if not stopping) */
  stoppingSince: number | null;
};

export type Trip = {
  startedAt: Date;
  endedAt: Date;
  startLat: number;
  startLng: number;
  endLat: number;
  endLng: number;
  distanceMeters: number;
  samples: GpsSample[];
};

export function makeInitialState(): DetectorState {
  return { status: 'idle', samples: [], stoppingSince: null };
}

export type StepResult = {
  state: DetectorState;
  /** Emitted if a trip just completed */
  emittedTrip: Trip | null;
};

/**
 * Process one GPS sample. Returns the new state and possibly an emitted trip.
 *
 * Flow:
 *   idle    → sample arrives with sustained motion         → in_trip
 *   in_trip → speed drops below stop threshold             → stopping
 *   stopping → speed picks up again                        → in_trip (still same trip)
 *   stopping → stayed below for stopDurationMs             → idle, EMIT TRIP
 */
export function step(
  state: DetectorState,
  sample: GpsSample,
  config: DetectionConfig = DEFAULT_DETECTION_CONFIG,
): StepResult {
  // Quality-gate the sample
  if (
    sample.accuracy != null &&
    sample.accuracy > config.maxAccuracyMeters
  ) {
    return { state, emittedTrip: null };
  }

  const speed = sample.speed ?? 0;
  const moving = speed >= config.motionStartSpeedMps;
  const stopped = speed < config.motionStopSpeedMps;

  switch (state.status) {
    case 'idle':
      if (moving) {
        return {
          state: {
            status: 'in_trip',
            samples: [sample],
            stoppingSince: null,
          },
          emittedTrip: null,
        };
      }
      return { state, emittedTrip: null };

    case 'in_trip':
      if (stopped) {
        return {
          state: {
            status: 'stopping',
            samples: [...state.samples, sample],
            stoppingSince: sample.timestamp,
          },
          emittedTrip: null,
        };
      }
      return {
        state: {
          ...state,
          samples: [...state.samples, sample],
        },
        emittedTrip: null,
      };

    case 'stopping': {
      const elapsedStopping =
        sample.timestamp - (state.stoppingSince ?? sample.timestamp);

      if (elapsedStopping >= config.stopDurationMs) {
        // Trip is over — emit the old trip without the current sample
        const trip = buildTrip(state.samples);
        const meetsMin =
          trip.distanceMeters >= config.minTripMeters &&
          trip.endedAt.getTime() - trip.startedAt.getTime() >=
            config.minTripDurationMs;

        const emittedTrip = meetsMin ? trip : null;
        
        // Evaluate the current sample from scratch
        const nextResult = step(makeInitialState(), sample, config);

        return {
          state: nextResult.state,
          emittedTrip: emittedTrip || nextResult.emittedTrip,
        };
      }

      if (moving) {
        // Resume — false alarm, picked up speed again
        return {
          state: {
            status: 'in_trip',
            samples: [...state.samples, sample],
            stoppingSince: null,
          },
          emittedTrip: null,
        };
      }

      // Still stopping but threshold not met.
      // Reset the timer if we are creeping (>1.5 m/s) so traffic doesn't end the trip.
      const samplesWithCurrent = [...state.samples, sample];
      const newStoppingSince = stopped ? state.stoppingSince : sample.timestamp;

      return {
        state: { ...state, samples: samplesWithCurrent, stoppingSince: newStoppingSince },
        emittedTrip: null,
      };
    }
  }
}

/**
 * Force-emit the current trip regardless of state. Called when the app
 * goes to background/terminated to avoid losing in-flight trips.
 */
export function forceEnd(
  state: DetectorState,
  config: DetectionConfig = DEFAULT_DETECTION_CONFIG,
): StepResult {
  if (state.status === 'idle' || state.samples.length < 2) {
    return { state: makeInitialState(), emittedTrip: null };
  }

  const trip = buildTrip(state.samples);
  const meetsMin =
    trip.distanceMeters >= config.minTripMeters &&
    trip.endedAt.getTime() - trip.startedAt.getTime() >=
      config.minTripDurationMs;

  return {
    state: makeInitialState(),
    emittedTrip: meetsMin ? trip : null,
  };
}

function buildTrip(samples: GpsSample[]): Trip {
  const first = samples[0];
  const last = samples[samples.length - 1];
  return {
    startedAt: new Date(first.timestamp),
    endedAt: new Date(last.timestamp),
    startLat: first.latitude,
    startLng: first.longitude,
    endLat: last.latitude,
    endLng: last.longitude,
    distanceMeters: pathDistance(samples),
    samples,
  };
}

/**
 * Sum point-to-point haversine distances along the path. Accurate enough
 * for trip-level reporting; we don't need geodesic precision.
 */
export function pathDistance(samples: GpsSample[]): number {
  let total = 0;
  for (let i = 1; i < samples.length; i++) {
    total += haversineMeters(
      samples[i - 1].latitude,
      samples[i - 1].longitude,
      samples[i].latitude,
      samples[i].longitude,
    );
  }
  return total;
}

/** Haversine great-circle distance in meters. */
export function haversineMeters(
  lat1: number,
  lon1: number,
  lat2: number,
  lon2: number,
): number {
  const R = 6_371_000; // earth radius in meters
  const toRad = (d: number) => (d * Math.PI) / 180;
  const dLat = toRad(lat2 - lat1);
  const dLon = toRad(lon2 - lon1);
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRad(lat1)) *
      Math.cos(toRad(lat2)) *
      Math.sin(dLon / 2) ** 2;
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return R * c;
}

/**
 * Convert meters to miles for display.
 */
export function metersToMiles(m: number): number {
  return m / 1609.344;
}
