import { test } from 'node:test';
import assert from 'node:assert/strict';
import { calendarDate, type EmailInput, parseEmail } from '../_shared/emailParsers.ts';

const parse = (email: Partial<EmailInput>) =>
  parseEmail({ from: '', subject: '', textBody: '', htmlBody: '', date: 'Thu, 12 Mar 2026 10:00:00 -0500', ...email });

test('Amazon: grand total and tax, not the subtotal or "total before tax"', () => {
  const r = parse({
    from: 'Amazon.com <auto-confirm@amazon.com>',
    textBody: 'Item(s) Subtotal: $40.00\nTotal before tax: $40.00\nEstimated tax to be collected: $3.20\nGrand Total: $43.20',
  });
  assert.deepEqual(r, { vendor: 'Amazon', totalCents: 4320, taxCents: 320, currency: 'USD', txnDate: '2026-03-12', source: 'amazon' });
});

test('Uber ride: the total, even when the subtotal comes first and the footer sells Uber Eats', () => {
  const r = parse({
    from: 'Uber Receipts <noreply@uber.com>',
    subject: 'Your Thursday trip with Uber',
    textBody: 'Subtotal $15.00\nTax $1.20\nTotal $16.20\nHungry? Order with Uber Eats',
  });
  assert.equal(r.vendor, 'Uber');
  assert.equal(r.totalCents, 1620);
  assert.equal(r.taxCents, 120);
});

test('Uber Eats, Lyft and DoorDash', () => {
  const eats = parse({ from: 'Uber Eats <noreply@uber.com>', textBody: 'Total $22.10' });
  assert.deepEqual([eats.vendor, eats.totalCents], ['Uber Eats', 2210]);

  const lyft = parse({ from: 'Lyft <no-reply@lyftmail.com>', textBody: 'You paid $18.47' });
  assert.deepEqual([lyft.vendor, lyft.totalCents], ['Lyft', 1847]);

  const dash = parse({
    from: 'DoorDash <no-reply@doordash.com>',
    subject: "Order from Joe's Pizza is on the way",
    textBody: 'Total: $31.05',
  });
  assert.deepEqual([dash.vendor, dash.totalCents], ["Joe's Pizza (DoorDash)", 3105]);
});

test('"Your order from Etsy" is Etsy, not a DoorDash restaurant', () => {
  const r = parse({ from: 'Etsy <transaction@etsy.com>', subject: 'Your order from Etsy', textBody: 'Order total: $24.00' });
  assert.deepEqual([r.vendor, r.totalCents, r.source], ['Etsy', 2400, 'generic']);
});

test('Stripe: the business named in the subject', () => {
  const r = parse({
    from: 'Acme <receipts+acct_123@stripe.com>',
    subject: 'Your receipt from Acme Inc. #1234-5678',
    textBody: 'Amount paid $1,234.50',
  });
  assert.deepEqual([r.vendor, r.totalCents], ['Acme Inc.', 123450]);
});

test('a look-alike domain gets no special treatment', () => {
  const r = parse({ from: 'billing@notuber.com', textBody: 'Total $5.00' });
  assert.deepEqual([r.vendor, r.source], ['Notuber', 'generic']);
});

test('vendor from the domain when the sender has only a role name', () => {
  assert.equal(parse({ from: 'Orders <orders@shop.acme.co.uk>' }).vendor, 'Acme');
  assert.equal(parse({ from: 'no-reply@mail.squarespace.com' }).vendor, 'Squarespace');
});

const GMAIL_FORWARD = `---------- Forwarded message ---------
From: Amazon.com <auto-confirm@amazon.com>
Date: Wed, Dec 30, 2026 at 9:02 AM
Subject: Your Amazon.com order
To: <jordan@example.com>

Order Total: $38.99`;

test('forwarded by hand: original sender and date, never the user', () => {
  const r = parse({
    from: 'Jordan Rivera <jordan@example.com>',
    subject: 'Fwd: Your Amazon.com order',
    textBody: GMAIL_FORWARD,
    date: 'Sat, 02 Jan 2027 08:00:00 -0600',
  });
  assert.deepEqual([r.vendor, r.totalCents, r.txnDate], ['Amazon', 3899, '2026-12-30']);
});

test('forwarded from Apple Mail and Outlook, as HTML only', () => {
  const apple = parse({
    from: 'Jordan <jordan@example.com>',
    subject: 'Fwd: Receipt',
    htmlBody:
      '<div>Begin forwarded message:</div><div><b>From: </b>Lyft &lt;no-reply@lyftmail.com&gt;</div>' +
      '<div><b>Subject: </b>Your ride</div><div><b>Date: </b>November 3, 2026 at 7:15:00 PM CST</div><p>Total</p><p>$12.40</p>',
  });
  assert.deepEqual([apple.vendor, apple.totalCents, apple.txnDate], ['Lyft', 1240, '2026-11-03']);

  const outlook = parse({
    from: 'Jordan <jordan@example.com>',
    subject: 'FW: Your receipt from Figma #99',
    htmlBody:
      '<p>From: Figma &lt;receipts@stripe.com&gt;<br>Sent: Tuesday, November 3, 2026 7:15 PM<br>' +
      'To: Jordan<br>Subject: Your receipt from Figma #99</p><table><tr><td>Amount paid</td><td>$15.00</td></tr></table>',
  });
  assert.deepEqual([outlook.vendor, outlook.totalCents, outlook.txnDate], ['Figma', 1500, '2026-11-03']);
});

test('forwarded with no trace of the sender: the vendor stays empty', () => {
  const r = parse({ from: 'Jordan Rivera <jordan@example.com>', subject: 'Fwd: receipt', textBody: 'Total: $9.00' });
  assert.deepEqual([r.vendor, r.totalCents], [null, 900]);
});

test('no labeled total means no total, even with other amounts around', () => {
  const r = parse({ from: 'Uber <noreply@uber.com>', textBody: 'You saved $200.00! Refer a friend for $50.00.' });
  assert.equal(r.totalCents, null);
});

test('calendarDate keeps the date where it was written', () => {
  // 8:15pm in Dallas is already January 1, 2027 in UTC.
  assert.equal(calendarDate('Thu, 31 Dec 2026 20:15:00 -0600'), '2026-12-31');
  assert.equal(calendarDate('Dec 31, 2026 at 11:59 PM'), '2026-12-31');
  assert.equal(calendarDate('2026-12-31T23:59:00Z'), '2026-12-31');
  assert.equal(calendarDate('Feb 30, 2026'), null);
  assert.equal(calendarDate(''), null);
});

const amounts = (textBody: string, over: Partial<EmailInput> = {}) => {
  const r = parse({ from: 'Acme <orders@acme.com>', textBody, ...over });
  return [r.totalCents, r.taxCents, r.currency];
};

test('a tax rate is not the tax, and a price before tax is not the tax either', () => {
  assert.deepEqual(amounts('Sales Tax 8.25%: $3.47\nTotal $45.53'), [4553, 347, 'USD']);
  assert.deepEqual(amounts('Tax (8.25%) $3.47\nTotal $45.53'), [4553, 347, 'USD']);
  assert.deepEqual(amounts('Tax: 8.25%\nTotal: $45.53'), [4553, null, 'USD']);
  for (const before of ['Pre-tax: $40.00', 'Price excl. tax $40.00', 'Price without tax $40.00', 'Before tax: $40.00']) {
    assert.deepEqual(amounts(`${before}\nTax: $3.30\nTotal: $43.30`), [4330, 330, 'USD'], before);
  }
  assert.deepEqual(amounts('Total incl. tax: $43.30'), [null, null, null]);
});

test('only the real total counts', () => {
  assert.equal(amounts('Items total: $40.00\nShipping: $5.00\nTotal: $45.00')[0], 4500);
  assert.equal(amounts('Total savings: $5.00\nThanks for shopping. Total: $43.30')[0], 4330);
  assert.equal(amounts('Estimated order total: $40.00')[0], null);
  assert.equal(amounts('Total (USD): $43.30')[0], 4330);
  assert.equal(amounts('Total - $43.30')[0], 4330);
  assert.equal(amounts('Total $43.30\nCard charged\nTotal $43.30')[0], 4330);
});

test('two different totals under one label: no guess', () => {
  assert.equal(amounts('Order Total: $12.00\nOrder Total: $30.00\nTotal: $12.00')[0], null);
});

test('a refund is not an expense', () => {
  assert.equal(amounts('Refund Total: $42.00')[0], null);
  assert.equal(amounts('Total -$42.00')[0], null);
  assert.equal(amounts('Total: -$42.00')[0], null);
  assert.equal(amounts('Total: $42.00', { subject: 'Your refund from Acme' })[0], null);
  assert.equal(amounts('Total: $42.00\nSee our refund policy.')[0], 4200);
});

test('a header row above a row of amounts is not misread', () => {
  const cells = (tag: string, list: string[]) => `<tr>${list.map((c) => `<${tag}>${c}</${tag}>`).join('')}</tr>`;
  const row = ['$40.00', '$3.30', '$43.30'];
  assert.deepEqual(amounts('Subtotal Tax Total\n$40.00 $3.30 $43.30'), [null, null, null]);
  assert.deepEqual(
    amounts('', { htmlBody: `<table>${cells('th', ['Subtotal', 'Tax', 'Total'])}${cells('td', row)}</table>` }),
    [null, null, null],
  );
  // The usual layout, one label and amount per row
  assert.deepEqual(
    amounts('', { htmlBody: `<table>${cells('td', ['Tax', '$3.30'])}${cells('td', ['Total', '$43.30'])}</table>` }),
    [4330, 330, 'USD'],
  );
});

test('other currencies are named, or left out when the mark is unknown', () => {
  assert.deepEqual(amounts('Total: 42.00 EUR'), [4200, null, 'EUR']);
  assert.deepEqual(amounts('Total: $42.00 CAD'), [4200, null, 'CAD']);
  assert.deepEqual(amounts('Total: GBP 42.00'), [4200, null, 'GBP']);
  assert.deepEqual(amounts('Total: US$42.00'), [4200, null, 'USD']);
  for (const text of ['Total: €42.00', 'Total: 42.00 €', 'Total: 42.00 kr', 'Total: CA$42.00']) {
    assert.deepEqual(amounts(text), [null, null, null], text);
  }
});

test('numeric HTML entities are read', () => {
  assert.equal(amounts('', { htmlBody: '<p>Total:&#160;&#36;43.30</p>' })[0], 4330);
  assert.equal(amounts('', { htmlBody: '<p>Total:&#xA0;$43.30</p>' })[0], 4330);
});

test('an amount is never read out of a style or script block', () => {
  assert.equal(amounts('', { htmlBody: '<style>/* Total $1.00 */</style><p>Total $2.00</p><script>Total $3.00</script>' })[0], 200);
});

test('hostile or oddly padded emails are read in well under a second', () => {
  const n = 100_000;
  const bodies: Array<Partial<EmailInput>> = [
    { textBody: `Total${' '.repeat(n)}x` },
    { textBody: 'Total \n '.repeat(n / 10) },
    { htmlBody: `<table><tr><td>Total</td>${'</tr><tr>'.repeat(n / 10)}<td>x</td></table>` },
    { htmlBody: '<'.repeat(n) },
    { htmlBody: '<style>'.repeat(n / 7) },
    { subject: 'Fwd: x', textBody: '\n'.repeat(n) },
    { subject: 'Fwd: x', textBody: '>\n'.repeat(n / 2) },
    { textBody: '-'.repeat(n) },
    { textBody: `Total $${'1'.repeat(n)}` },
    { subject: `Your receipt from ${'a '.repeat(500)}` , from: `a${' '.repeat(n)}` },
  ];
  for (const body of bodies) {
    const start = performance.now();
    parse(body);
    const ms = performance.now() - start;
    assert.ok(ms < 500, `${JSON.stringify(body).slice(0, 60)} took ${ms.toFixed(0)} ms`);
  }
});
