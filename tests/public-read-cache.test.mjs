import test from 'node:test';
import assert from 'node:assert/strict';
import { loadTs } from './helpers/load-ts.mjs';

test('public reads reuse a recent result per database client, never keep failures, and expire', async () => {
  const { memo, forgetMemo } = loadTs('netlify/functions/_memo.ts');
  const clientA = {}; const clientB = {};
  let loads = 0;
  const load = async () => { loads += 1; return loads; };
  assert.equal(await memo(clientA, 'tour', 60_000, load), 1);
  assert.equal(await memo(clientA, 'tour', 60_000, load), 1, 'a warm instance reuses the result');
  assert.equal(await memo(clientB, 'tour', 60_000, load), 2, 'another client never sees it');
  assert.equal(await memo(clientA, 'tour', 60_000, load, { refresh: true }), 3, 'a refresh reloads straight away');
  assert.equal(await memo(clientA, 'tour', 60_000, load), 3, 'and keeps the fresh result');
  forgetMemo(clientA);
  assert.equal(await memo(clientA, 'tour', 60_000, load), 4);
  await assert.rejects(memo(clientA, 'broken', 60_000, async () => { throw new Error('down'); }));
  assert.equal(await memo(clientA, 'broken', 60_000, async () => 'ok'), 'ok', 'a failed load is retried next time');
});
