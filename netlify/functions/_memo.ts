// Small per-instance cache for public reads. Netlify keeps a warm function
// instance alive between requests, so remembering a result for a few seconds
// saves a round trip to the database on every tap. Entries belong to one
// database client, failed loads are never kept, and each entry expires on its
// own so admin changes show up quickly.
type Entry = { expires: number; value: Promise<unknown> };
const scopes = new WeakMap<object, Map<string, Entry>>();

export function memo<T>(scope: object, key: string, ttlMs: number, load: () => Promise<T>, options: { refresh?: boolean } = {}): Promise<T> {
  let entries = scopes.get(scope);
  if (!entries) { entries = new Map(); scopes.set(scope, entries); }
  const now = Date.now();
  const hit = entries.get(key);
  if (hit && hit.expires > now && !options.refresh) return hit.value as Promise<T>;
  const value = load();
  const cache = entries;
  cache.set(key, { expires: now + ttlMs, value });
  value.catch(() => { if (cache.get(key)?.value === value) cache.delete(key); });
  return value;
}

// Drops everything remembered for one database client (used by tests that
// change data between reads).
export function forgetMemo(scope: object) {
  scopes.delete(scope);
}
