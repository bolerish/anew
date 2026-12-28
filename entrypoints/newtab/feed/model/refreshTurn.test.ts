import { afterEach, beforeEach, expect, test, vi } from "vitest";

import { refreshInTurn } from "./refreshTurn";
import { feedCacheStorage } from "./store";

const LOCK = "min:feed-refresh";

beforeEach(() => {
  vi.useFakeTimers({ toFake: ["setInterval", "clearInterval", "performance"] });
});
afterEach(() => {
  vi.restoreAllMocks();
  vi.useRealTimers();
});

/** Another tab that is refreshing until it is released. */
function otherTab() {
  let release: () => void = () => {};
  const done = navigator.locks.request(LOCK, () => new Promise<void>((resolve) => (release = resolve)));
  return { done, release: () => release() };
}
const save = async (fetchedAt: number) =>
  feedCacheStorage.setValue({
    "https://x.example/rss": { fetchedAt, error: null, feedUrl: null, etag: null, lastModified: null, items: [] },
  });

test("a refresh waits for another tab that keeps saving, however long that takes", async () => {
  const other = otherTab();
  const refresh = vi.fn<() => Promise<void>>(async () => {});
  const running = refreshInTurn(refresh);
  await vi.advanceTimersByTimeAsync(15_000);
  await save(1);
  await vi.advanceTimersByTimeAsync(15_000);
  await save(2);
  await vi.advanceTimersByTimeAsync(15_000);
  expect(refresh).not.toHaveBeenCalled();

  other.release();
  await running;
  expect(refresh).toHaveBeenCalledTimes(1);
  expect(vi.getTimerCount()).toBe(0);
});

test("a visible tab takes the turn from one that stopped saving, and a hidden tab waits", async () => {
  const other = otherTab();
  other.done.catch(() => {});
  const visibility = vi.spyOn(document, "hidden", "get").mockReturnValue(true);
  const refresh = vi.fn<() => Promise<void>>(async () => {});
  const running = refreshInTurn(refresh);
  await vi.advanceTimersByTimeAsync(60_000);
  expect(refresh).not.toHaveBeenCalled();

  visibility.mockReturnValue(false);
  await vi.advanceTimersByTimeAsync(1_000);
  await running;
  expect(refresh).toHaveBeenCalledTimes(1);
  await expect(other.done).rejects.toThrow("stolen");
});

test("a run that loses its turn to another tab still ends normally, and only then", async () => {
  let finish: () => void = () => {};
  const refresh = vi.fn<() => Promise<void>>(() => new Promise<void>((resolve) => (finish = resolve)));
  const ended = vi.fn<() => void>();
  const running = refreshInTurn(refresh).then(ended);
  await vi.waitFor(() => expect(refresh).toHaveBeenCalled());

  await navigator.locks.request(LOCK, { steal: true }, async () => {});
  await vi.advanceTimersByTimeAsync(0);
  expect(ended).not.toHaveBeenCalled();
  finish();
  await running;
  expect(ended).toHaveBeenCalledTimes(1);
});

test("a failed refresh is reported once and passes the turn on", async () => {
  const failing = vi.fn<() => Promise<void>>(async () => {
    throw new Error("broken");
  });
  await expect(refreshInTurn(failing)).rejects.toThrow("broken");
  expect(failing).toHaveBeenCalledTimes(1);
  const next = vi.fn<() => Promise<void>>(async () => {});
  await refreshInTurn(next);
  expect(next).toHaveBeenCalledTimes(1);
});
