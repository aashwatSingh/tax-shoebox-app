import { test } from 'node:test';
import assert from 'node:assert/strict';
import { forceEnd, type GpsSample, haversineMeters, makeInitialState, step, type Trip } from '../mileageDetector.ts';

/** Driving due north, one sample every 10 seconds. `speeds` in m/s. */
function drive(speeds: number[], accuracy = 10) {
  let state = makeInitialState();
  let latitude = 32.9;
  const trips: Trip[] = [];
  speeds.forEach((speed, i) => {
    latitude += (speed * 10) / 111_195;
    const sample: GpsSample = { latitude, longitude: -96.7, speed, accuracy, timestamp: i * 10_000 };
    const result = step(state, sample);
    state = result.state;
    if (result.emittedTrip) trips.push(result.emittedTrip);
  });
  return { state, trips };
}
const many = (speed: number, samples: number) => Array<number>(samples).fill(speed);

test('one drive makes one trip with the right distance', () => {
  const { trips } = drive([...many(0, 3), ...many(15, 20), ...many(0, 12)]);
  assert.equal(trips.length, 1);
  assert.ok(Math.abs(trips[0].distanceMeters - 19 * 150) < 20, String(trips[0].distanceMeters));
});

test('a red light does not split a trip', () => {
  const { trips } = drive([...many(15, 10), ...many(0, 6), ...many(15, 10), ...many(0, 12)]);
  assert.equal(trips.length, 1);
});

test('walking, short hops and bad GPS make no trip', () => {
  assert.equal(drive([...many(1.4, 60), ...many(0, 12)]).trips.length, 0);
  assert.equal(drive([...many(15, 3), ...many(0, 12)]).trips.length, 0);
  assert.equal(drive([...many(15, 20), ...many(0, 12)], 200).trips.length, 0);
});

test('ending early keeps a trip that is long enough', () => {
  const { state } = drive(many(15, 20));
  assert.ok(forceEnd(state).emittedTrip);
  assert.equal(forceEnd(makeInitialState()).emittedTrip, null);
});

test('haversine distance matches a known one (Dallas to Austin, about 293 km)', () => {
  const km = haversineMeters(32.7767, -96.797, 30.2672, -97.7431) / 1000;
  assert.ok(Math.abs(km - 293) < 3, String(km));
});
