import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createInboundEmailHandler } from '../inbound-email/handler.ts';
import { withServerErrors } from '../_shared/cors.ts';
import { captureErrors, FakeSupabase, post } from './fakeSupabase.ts';

const ALICE = '11111111-1111-4111-8111-111111111111';
const SECRET = 'postmark-secret';

function setup() {
  const db = new FakeSupabase();
  db.tables.email_addresses.push({ user_id: ALICE, short_id: 'abc2345', is_active: true });
  const handler = withServerErrors('inbound-email', createInboundEmailHandler({ admin: db, webhookAuth: SECRET }));
  return { db, send: (mail: object, token = SECRET) => handler(post(mail, token)) };
}

const AMAZON = {
  FromFull: { Email: 'auto-confirm@amazon.com', Name: 'Amazon.com' },
  ToFull: [{ Email: 'u-abc2345@inbound.taxshoebox.com' }],
  Subject: 'Your order',
  TextBody: 'Order Total: $38.99',
  HtmlBody: '',
  Date: 'Thu, 12 Mar 2026 10:00:00 -0500',
  MessageID: 'msg-1',
};
const file = (over: object = {}) => ({
  Name: 'receipt.pdf',
  Content: btoa('%PDF-1.7'),
  ContentType: 'application/pdf',
  ContentLength: 20_000,
  ...over,
});

test('only Postmark, with the shared secret, gets in', async () => {
  const { db, send } = setup();
  assert.equal((await send(AMAZON, 'wrong')).status, 401);
  assert.equal(db.tables.receipts.length, 0);

  const open = createInboundEmailHandler({ admin: db, webhookAuth: '' });
  assert.equal((await open(post(AMAZON, 'anything'))).status, 401);
});

test('a receipt in the email body is saved and sent to categorization', async () => {
  const { db, send } = setup();
  const res = await send(AMAZON);
  assert.equal(res.status, 200);
  const [r] = db.tables.receipts;
  assert.deepEqual(
    [r.user_id, r.vendor, r.vendor_normalized, r.total_cents, r.txn_date, r.ocr_status],
    [ALICE, 'Amazon', 'amazon', 3899, '2026-03-12', 'manual'],
  );
  assert.deepEqual(db.invoked, [{ name: 'categorize-receipt', body: { receipt_id: r.id } }]);
});

test('the same email delivered twice makes one receipt and one paid call', async () => {
  const { db, send } = setup();
  await send(AMAZON);
  const again = await send(AMAZON);
  assert.equal(again.status, 200);
  assert.equal(db.tables.receipts.length, 1);
  assert.equal(db.invoked.length, 1);
});

test('a PDF is uploaded under the user and sent to OCR', async () => {
  const { db, send } = setup();
  await send({ ...AMAZON, Attachments: [file({ ContentType: 'application/octet-stream' })] });
  const [r] = db.tables.receipts;
  assert.equal(r.image_path, `${ALICE}/${r.id}.pdf`);
  assert.equal(db.storageObjects[r.image_path].type, 'application/pdf');
  assert.equal(db.invoked[0].name, 'process-receipt');
});

test('storage down: 500 so Postmark retries, and the retry finishes the same receipt', async () => {
  const { db, send } = setup();
  const mail = { ...AMAZON, Attachments: [file()] };
  db.uploadsFail = true;
  const { result: first, logs } = await captureErrors(() => send(mail));
  assert.equal(first.status, 500);
  assert.ok(!(await first.text()).includes('storage is down'));
  assert.match(logs, /storage is down/);

  db.uploadsFail = false;
  assert.equal((await send(mail)).status, 200);
  assert.equal(db.tables.receipts.length, 1);
  assert.ok(db.tables.receipts[0].image_path);
  assert.equal(db.invoked.length, 1);
});

test('a logo shown inside the email does not replace the receipt text', async () => {
  const { db, send } = setup();
  const logo = file({ Name: 'logo.png', ContentType: 'image/png', ContentID: '<logo@amazon>' });
  await send({ ...AMAZON, HtmlBody: '<img src="cid:logo@amazon">', Attachments: [logo] });
  assert.equal(db.tables.receipts[0].total_cents, 3899);
  assert.deepEqual(Object.keys(db.storageObjects), []);
});

test('a photo pasted into an otherwise empty email is read as the receipt', async () => {
  const { db, send } = setup();
  const photo = file({ Name: 'IMG_1.jpg', ContentType: 'image/jpeg', ContentID: '<img1>' });
  await send({ ...AMAZON, TextBody: '', HtmlBody: '<img src="cid:img1">', Attachments: [photo] });
  assert.match(db.tables.receipts[0].image_path, /\.jpg$/);
});

test('files the bucket would refuse are skipped, and the body is read instead', async () => {
  const { db, send } = setup();
  const tooBig = file({ ContentLength: 11 * 1024 * 1024 });
  const gif = file({ Name: 'promo.gif', ContentType: 'image/gif' });
  await send({ ...AMAZON, Attachments: [tooBig, gif] });
  assert.equal(db.tables.receipts[0].total_cents, 3899);
});

test('an unreadable email still shows up, marked for the user to fix', async () => {
  const { db, send } = setup();
  await send({ ...AMAZON, TextBody: 'Thanks for your order!' });
  const [r] = db.tables.receipts;
  assert.equal(r.ocr_status, 'failed');
  assert.match(r.ocr_error, /fill it in/);
  assert.equal(db.invoked.length, 0);
});

test('mail to an unknown or switched-off address is dropped without a retry', async () => {
  const { db, send } = setup();
  db.tables.email_addresses[0].is_active = false;
  for (const Email of ['u-abc2345@inbound.taxshoebox.com', 'u-zzz@inbound.taxshoebox.com', 'hi@taxshoebox.com']) {
    const res = await send({ ...AMAZON, ToFull: [{ Email }] });
    assert.deepEqual([res.status, (await res.json()).ignored], [200, 'unknown_address']);
  }
  assert.equal(db.tables.receipts.length, 0);
});

test("when OCR can't be started, the receipt is marked failed so the app offers a retry", async () => {
  for (const mode of ['error', 'throw'] as const) {
    const { db, send } = setup();
    db.invokeMode = mode;
    const { result: res } = await captureErrors(() => send({ ...AMAZON, Attachments: [file()] }));
    assert.equal(res.status, 200);
    assert.equal(db.tables.receipts[0].ocr_status, 'failed');
    assert.match(db.tables.receipts[0].ocr_error, /Try again/);
  }
});

test('the currency is saved with the total', async () => {
  const { db, send } = setup();
  await send({ ...AMAZON, TextBody: 'Order Total: 42.00 EUR' });
  assert.deepEqual([db.tables.receipts[0].total_cents, db.tables.receipts[0].currency], [4200, 'EUR']);
});
