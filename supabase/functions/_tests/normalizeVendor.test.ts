// The app writes a user's corrections to vendor_cache under a key it computes
// itself, so its copy of normalizeVendor must agree with the server's.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { normalizeVendor as inApp } from '../../../app/src/lib/format.ts';
import { normalizeVendor } from '../_shared/types.ts';

test('store numbers, suffixes and case do not split a vendor', () => {
  for (const raw of ['Staples #221', 'STAPLES, INC.', 'The Staples Store 0042', '  staples ']) {
    assert.equal(normalizeVendor(raw), 'staples', raw);
  }
  assert.equal(normalizeVendor('#1234'), '');
  assert.equal(normalizeVendor(null), '');
});

test('the app and the server compute the same key', () => {
  for (const raw of ['B&H Photo', "Torchy's Tacos #12", 'SQ *LUMEN PRINT LAB', 'A1 Storage Co.', 'Café Río', '7-Eleven', '']) {
    assert.equal(inApp(raw), normalizeVendor(raw), raw);
  }
});
