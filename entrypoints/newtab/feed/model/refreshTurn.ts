import { feedCacheStorage } from "./store";

const LOCK = "min:feed-refresh";
/** Longer than one request may take, so another tab that still works has saved something by then. */
const STALLED_MS = 20_000;

/**
 * Run `refresh` once no other tab is refreshing. By then the feeds the other tab loaded are fresh, so they are not
 * requested again. A tab the reader is looking at does not wait for one that has stopped saving: it takes the turn.
 */
export async function refreshInTurn(refresh: () => Promise<void>): Promise<void> {
  let own: Promise<void> | undefined;
  let lastSave = performance.now();
  const stalled = new AbortController();
  const unwatch = feedCacheStorage.watch(() => {
    lastSave = performance.now();
  });
  const timer = setInterval(() => {
    if (!document.hidden && performance.now() - lastSave > STALLED_MS) stalled.abort();
  }, 1000);
  const stopWaiting = () => {
    clearInterval(timer);
    unwatch();
  };
  const start = () => {
    stopWaiting();
    own = refresh();
    return own;
  };

  try {
    await navigator.locks.request(LOCK, { signal: stalled.signal }, start).catch((error: unknown) => {
      if (own || !stalled.signal.aborted) throw error;
      return navigator.locks.request(LOCK, { steal: true }, start);
    });
  } catch (error) {
    // Also when another tab took the turn from this one. The run still goes on here, and its results are merged.
    if (!own) throw error;
    await own;
  } finally {
    stopWaiting();
  }
}
