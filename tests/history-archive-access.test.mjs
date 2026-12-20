import test from 'node:test';
import assert from 'node:assert/strict';
import { loadTs } from './helpers/load-ts.mjs';

// Minimal Supabase stand-in: only the chained calls the tour resolver uses.
function client(tables) {
  return {
    from(name) {
      let rows = [...(tables[name] ?? [])];
      const query = {
        select: () => query,
        eq: (key, value) => { rows = rows.filter((row) => row[key] === value); return query; },
        order: () => query,
        limit: (n) => { rows = rows.slice(0, n); return query; },
        then: (resolve) => resolve({ data: rows, error: null }),
      };
      return query;
    },
  };
}

const id = (n) => `00000000-0000-4000-8000-00000000000${n}`;
const tours = [
  { id: id(1), name: 'Next tour', year: 2027, status: 'planned', is_current_public: true },
  { id: id(2), name: 'Last tour', year: 2026, status: 'complete', is_current_public: false },
  { id: id(3), name: 'QA tour', year: 2099, status: 'complete', is_current_public: false, is_test: true },
  { id: id(4), name: 'Private plan', year: 2028, status: 'planned', is_current_public: false },
];

test('History can open a finished tour by id, but never a test or unpublished tour', async () => {
  const { getRequestedPublicTour, requestedTourId } = loadTs('netlify/functions/_publicData.ts');
  const db = client({ tours });
  assert.equal((await getRequestedPublicTour(db)).id, id(1), 'no id means the current tour');
  assert.equal((await getRequestedPublicTour(db, id(2))).id, id(2), 'a complete tour is readable');
  assert.equal(await getRequestedPublicTour(db, id(3)), undefined, 'test tours stay hidden');
  assert.equal(await getRequestedPublicTour(db, id(4)), undefined, 'a private planned tour stays hidden');
  assert.equal(await getRequestedPublicTour(db, 'not-a-uuid'), undefined);
  assert.equal(requestedTourId({ queryStringParameters: { tourId: ` ${id(2)} ` } }), id(2));
  assert.equal(requestedTourId({}), undefined);
});
