/** Session memory only: never persist private API responses in browser storage. */
export class ReadCache {
  private entries = new Map<string, {value: unknown; expires: number}>();
  private pending = new Map<string, {controller: AbortController; promise: Promise<unknown>; readers: number; fresh: boolean}>();
  private generation = 0;
  constructor(private now = () => Date.now()) {}

  clear() {
    for (const request of this.pending.values()) request.controller.abort();
    this.invalidate();
  }

  invalidate() {
    this.generation++;
    this.entries.clear();
    // Saving one record must not surface AbortError in unrelated page loaders.
    this.pending.clear();
  }

  async read<T>(key: string, ttl: number, load: (signal: AbortSignal) => Promise<T>, signal?: AbortSignal, fresh = false): Promise<T> {
    signal?.throwIfAborted();
    if (fresh) this.entries.delete(key);
    const saved = this.entries.get(key);
    if (saved && saved.expires > this.now()) return structuredClone(saved.value) as T;
    let request = this.pending.get(key);
    if (fresh && request && !request.fresh) request = undefined;
    if (!request) {
      const controller = new AbortController();
      const generation = this.generation;
      request = {controller, readers: 0, promise: Promise.resolve(), fresh};
      const current = request;
      request.promise = Promise.resolve().then(() => load(controller.signal)).then(value => {
        if (!controller.signal.aborted && generation === this.generation && this.pending.get(key) === current) {
          this.entries.delete(key);
          this.entries.set(key, {value: structuredClone(value), expires: this.now() + ttl});
          // Bound memory even when many search/filter combinations are visited.
          while (this.entries.size > 200) this.entries.delete(this.entries.keys().next().value!);
        }
        return value;
      }).finally(() => {if (this.pending.get(key) === current) this.pending.delete(key);});
      this.pending.set(key, request);
    }
    request.readers++;
    const current = request;
    return new Promise<T>((resolve, reject) => {
      let done = false;
      const finish = (action: () => void) => {
        if (done) return;
        done = true;
        signal?.removeEventListener('abort', abort);
        current.readers--;
        action();
        // A route/StrictMode remount can attach another reader in the same turn.
        queueMicrotask(() => {
          if (!current.readers && this.pending.get(key) === current) {
            this.pending.delete(key);
            current.controller.abort();
          }
        });
      };
      const abort = () => finish(() => reject(signal?.reason));
      signal?.addEventListener('abort', abort, {once: true});
      current.promise.then(value => finish(() => resolve(structuredClone(value) as T)), error => finish(() => reject(error)));
    });
  }
}

export const apiReadCache = new ReadCache();
const freshSignals = new WeakSet<AbortSignal>();
export const requestFreshReads = (signal: AbortSignal) => {freshSignals.add(signal);};
export const needsFreshRead = (signal?: AbortSignal) => Boolean(signal && freshSignals.has(signal));

export function readCacheTtl(path: string): number {
  const url = path.split('?', 1)[0]!;
  if (url === '/api/v1/catalog/filters' || url === '/api/v1/statuses' || url === '/api/v1/market/localizations') return 300_000;
  if (url.startsWith('/api/v1/catalog/')) return new URLSearchParams(path.split('?')[1]).get('pageSize') === '100' ? 120_000 : 30_000;
  // Bids and trading state must be refreshed much sooner than reference data.
  if (url === '/api/v1/market' || /^\/api\/v1\/market\/[^/]+$/.test(url)) return 5_000;
  if (url.startsWith('/api/v1/collection/') || url.startsWith('/api/v1/community/showcase') || url === '/api/v1/news' || url === '/api/v1/discussions') return 30_000;
  // Auth, chat, counters, administration and transactions always go to the server.
  return 0;
}
