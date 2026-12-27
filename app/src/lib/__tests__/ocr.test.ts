import { test } from 'node:test';
import assert from 'node:assert/strict';
import { scanState } from '../ocr.ts';

const NOW = Date.UTC(2026, 11, 1);
const state = (ocr_status: string, minutesAgo: number, image_path: string | null = 'u/r.jpg') =>
  scanState({ ocr_status, image_path, updated_at: new Date(NOW - minutesAgo * 60_000).toISOString() } as never, NOW);

test('a scan in progress is left alone, and a stuck one can be retried', () => {
  assert.equal(state('pending', 1), 'reading');
  assert.equal(state('pending', 3), 'needs_retry');
  // The server holds a running scan for 5 minutes, so don't offer it sooner
  assert.equal(state('processing', 5), 'reading');
  assert.equal(state('processing', 7), 'needs_retry');
});

test('finished scans show nothing, failed ones a retry', () => {
  assert.equal(state('done', 0), 'idle');
  assert.equal(state('manual', 0), 'idle');
  assert.equal(state('failed', 0), 'needs_retry');
});

test('with no photo there is nothing to retry', () => {
  assert.equal(state('failed', 0, null), 'needs_details');
  assert.equal(state('pending', 10, null), 'needs_details');
});
