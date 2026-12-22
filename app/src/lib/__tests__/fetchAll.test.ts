import { test } from 'node:test';
import assert from 'node:assert/strict';
import { fetchAll, PAGE_SIZE } from '../fetchAll.ts';

const table = (size: number) => {
  const rows = Array.from({ length: size }, (_, i) => i);
  let requests = 0;
  return {
    read: async (from: number, to: number) => {
      requests++;
      return { data: rows.slice(from, to + 1), error: null };
    },
    requests: () => requests,
  };
};

test('every row is read, past the 1,000-row limit', async () => {
  for (const [size, requests] of [[0, 1], [999, 1], [PAGE_SIZE, 2], [2_345, 3]]) {
    const t = table(size);
    const rows = await fetchAll(t.read);
    assert.equal(rows.length, size);
    assert.equal(new Set(rows).size, size);
    assert.equal(t.requests(), requests);
  }
});

test('an error is thrown, never turned into a smaller total', async () => {
  await assert.rejects(fetchAll(async () => ({ data: null, error: new Error('offline') })), /offline/);
});
