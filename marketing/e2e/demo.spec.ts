import { expect, test } from '@playwright/test';

// Any page error, console error or missing file fails the test it happened in.
test.beforeEach(({ page }) => {
  page.on('pageerror', (error) => expect.soft(error.message).toBe(''));
  page.on('console', (message) => message.type() === 'error' && expect.soft(message.text()).toBe(''));
  page.on('response', (response) => expect.soft(response.status(), response.url()).toBeLessThan(400));
});

test('from the landing page to a confirmed receipt', async ({ page }) => {
  await page.goto('./');
  await page.getByRole('link', { name: /try the demo/i }).click();
  await expect(page.getByRole('heading', { name: /your shoebox/i })).toBeVisible();

  await page.getByRole('link', { name: /start reviewing/i }).click();
  await expect(page.getByLabel('Vendor')).toHaveValue('Blue Bottle Coffee');
  await page.getByRole('button', { name: 'Use it' }).click();
  await page.getByRole('button', { name: /confirm/i }).click();
  await expect(page.getByLabel('Vendor')).toHaveValue('Uber');

  // The confirmation survives a reload, and so does the receipt's own address.
  await page.reload();
  await expect(page.getByLabel('Vendor')).toHaveValue('Uber');
  await page.goto('./app/receipts/?status=needs_review');
  await expect(page.getByText('Blue Bottle Coffee')).toHaveCount(0);
});

test('the landing page links to the source code', async ({ page }) => {
  await page.goto('./');
  const links = page.getByRole('link', { name: /github/i });
  await expect(links).toHaveCount(2);
  for (const link of await links.all()) {
    await expect(link).toHaveAttribute('href', 'https://github.com/aashwatSingh/tax-shoebox-app');
  }
});

test('the water runs behind the site and stays when you open the app', async ({ page }) => {
  await page.goto('./');
  const water = page.locator('canvas.ts-water');
  await expect(water).toHaveAttribute('data-live', 'true');
  await water.evaluate((el) => (el.dataset.sameCanvas = 'yes'));

  await page.getByRole('link', { name: /try the demo/i }).click();
  await expect(page.getByRole('heading', { name: /your shoebox/i })).toBeVisible();
  await expect(water).toHaveAttribute('data-same-canvas', 'yes');
});

test('the Schedule C export downloads and adds up', async ({ page }) => {
  await page.goto('./app/export/');
  const download = page.waitForEvent('download');
  await page.getByRole('button', { name: /line totals|csv/i }).first().click();
  const csv = await new Response((await (await download).createReadStream()) as unknown as ReadableStream).text();

  const rows = csv.trim().split('\r\n').map((line) => line.split(','));
  const totals = rows.pop()!;
  const deductible = rows.slice(1).reduce((sum, row) => sum + Math.round(Number(row.at(-1)) * 100), 0);
  expect(totals[1]).toBe('Total');
  expect(Math.round(Number(totals.at(-1)) * 100)).toBe(deductible);
});

test('a dropped photo becomes a receipt to review', async ({ page }) => {
  await page.goto('./app/capture/');
  const png = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==', 'base64');
  await page.locator('input[type=file]').first().setInputFiles({ name: 'lunch.png', mimeType: 'image/png', buffer: png });
  await page.getByRole('button', { name: 'Review' }).click();
  await expect(page.getByLabel('Vendor')).toHaveValue('');

  // The photo is kept in the browser, so it is still there after a reload.
  await page.reload();
  await expect(page.getByRole('main').locator('img[src^="blob:"]').first()).toBeVisible();
});

test('when the browser has no room left, it says so instead of losing receipts', async ({ page }) => {
  await page.goto('./app/capture/');
  await expect(page.getByRole('main').getByRole('heading').first()).toBeVisible();
  await page.evaluate(() => {
    let filler = 'x'.repeat(1 << 20);
    for (let i = 0; filler; i++) {
      try {
        localStorage.setItem(`filler${i}`, filler);
      } catch {
        filler = filler.slice(0, filler.length >> 1);
      }
    }
  });
  const png = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==', 'base64');
  await page.locator('input[type=file]').first().setInputFiles({ name: 'lunch.png', mimeType: 'image/png', buffer: png });
  await expect(page.getByText(/couldn't add lunch\.png.*storage is full/i)).toBeVisible();
  await expect(page.getByRole('button', { name: 'Review' })).toHaveCount(0);

  // An edit can't be refused, so the page warns that it won't last
  await page.goto('./app/receipts/?status=needs_review');
  await page.getByText('Blue Bottle Coffee').first().click();
  await page.getByLabel('Notes').fill('n'.repeat(5000));
  await page.getByRole('button', { name: 'Use it' }).click();
  await page.getByRole('button', { name: /confirm/i }).click();
  await expect(page.getByRole('alert').filter({ hasText: 'Not saved' })).toBeVisible();
});

test('no page scrolls sideways', async ({ page }) => {
  for (const path of ['', 'app/', 'app/receipts/', 'app/capture/', 'app/export/', 'app/settings/']) {
    await page.goto(`./${path}`);
    const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
    expect(overflow, path || 'landing page').toBeLessThanOrEqual(0);
  }
});
