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

test('order codes and web addresses do not split a vendor', () => {
  const same = (key: string, ...spellings: string[]) => {
    for (const raw of spellings) assert.equal(normalizeVendor(raw), key, raw);
  };
  same('amazon', 'AMAZON.COM*P71Q43B63 A', 'AMAZON.COM*FH5164X13', 'Amazon');
  same('facebk', 'FACEBK BNDRSJ3Q52', 'FACEBK *TNU4SLT9M2');
  same('cdw govt', 'CDW GOVT #FW70010', 'CDW GOVT #GC60582');
  same('grammarly', 'GRAMMARLY COS2TDSGH', 'WWW.GRAMMARLY.COM');
  same('cafe rio', 'Café Río', 'CAFE RIO #12');
  // A word with a store number attached is still a word
  same('whole foods market', 'WHOLE FOODS MARKET12', 'Whole Foods Market');
});

test('different vendors are never merged through their payment processor', () => {
  const keys = ['SQ *TOZERT', 'SQ *R2D2CAFE', 'TST* 4GATES9', 'PAYPAL *ANNA9SHOP', 'PAYPAL *BOB7SHOP', 'IN *4IMPRINT'].map(normalizeVendor);
  assert.equal(new Set(keys).size, keys.length, keys.join(', '));
  for (const bare of ['sq', 'tst', 'in', 'paypal']) assert.ok(!keys.includes(bare), bare);
});

test('the app and the server compute the same key', () => {
  for (const raw of ['B&H Photo', "Torchy's Tacos #12", 'SQ *LUMEN PRINT LAB', 'A1 Storage Co.', 'Café Río', '7-Eleven', '4IMPRINT, INC', 'AMAZON.COM*P71Q43B63 A', 'PAYPAL *ANNA9SHOP', '']) {
    assert.equal(inApp(raw), normalizeVendor(raw), raw);
  }
});
