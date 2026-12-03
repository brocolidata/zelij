/**
 * Lazy, de-duplicated, retryable loading of data sources.
 * `load(name)` does the real work (injected so it can be tested); `onStatus(name, status)` reports progress:
 *   { state: 'loading' | 'ready' | 'error', error?: string }
 */
export function createSourceLoader({ load, onStatus = () => {} }) {
  const inflight = new Map(); // name -> Promise (kept while loading or after success; removed on failure)

  function ensure(name) {
    if (inflight.has(name)) return inflight.get(name);
    onStatus(name, { state: 'loading' });
    const promise = Promise.resolve()
      .then(() => load(name))
      .then(
        () => onStatus(name, { state: 'ready' }),
        (error) => {
          inflight.delete(name); // allow retry
          onStatus(name, { state: 'error', error: error?.message ?? String(error) });
          throw error;
        }
      );
    inflight.set(name, promise);
    return promise;
  }

  /** Loads several sources in parallel (each only once). */
  function ensureMany(names) {
    return Promise.all([...new Set(names)].map(ensure));
  }

  /** Marks a source as already available (e.g. a file uploaded in this session). */
  function markReady(name) {
    inflight.set(name, Promise.resolve());
    onStatus(name, { state: 'ready' });
  }

  function retry(name) {
    inflight.delete(name);
    return ensure(name);
  }

  return { ensure, ensureMany, markReady, retry };
}
