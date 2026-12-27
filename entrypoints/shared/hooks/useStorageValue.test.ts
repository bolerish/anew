import { act, renderHook } from "@testing-library/react";
import { StrictMode } from "react";
import { expect, test, vi } from "vitest";
import { notifyError } from "~shared/lib/notify-error";

vi.mock("~shared/lib/notify-error", () => ({ notifyError: vi.fn<(error: unknown) => void>() }));

import { useStorageValue } from "./useStorageValue";
test("subscription beats stale reads and the latest value survives remount", async () => {
  const pending = Promise.withResolvers<number>();
  let receive!: (value: number) => void;
  const unwatch = vi.fn<() => void>();
  const storage = {
    getValue: () => pending.promise,
    watch: (callback: typeof receive) => {
      receive = callback;
      return unwatch;
    },
  };
  const { result, unmount } = renderHook(() => useStorageValue(storage, () => 10));
  act(() => receive(15));
  await act(async () => {
    pending.resolve(10);
    await pending.promise;
  });
  expect(result.current).toBe(15);
  unmount();
  expect(unwatch).toHaveBeenCalledOnce();
  expect(renderHook(() => useStorageValue(storage, () => 10)).result.current).toBe(15);
});

test("failed reads retain the fallback and report the error", async () => {
  const error = new Error("Storage unavailable");
  const storage = {
    getValue: async () => {
      throw error;
    },
    watch: () => () => {},
  };
  const { result } = renderHook(() => useStorageValue(storage, () => 10));
  await act(async () => {});
  expect(result.current).toBe(10);
  expect(notifyError).toHaveBeenCalledWith(error);
});

/** A storage item whose reads and change events the test controls. */
function createFakeStorage<T>() {
  const reads: PromiseWithResolvers<T>[] = [];
  const watchers = new Set<(value: T) => void>();
  return {
    reads,
    watchers,
    getValue: vi.fn<() => Promise<T>>(() => {
      const read = Promise.withResolvers<T>();
      reads.push(read);
      return read.promise;
    }),
    watch: vi.fn<(callback: (value: T) => void) => () => void>((callback) => {
      watchers.add(callback);
      return () => watchers.delete(callback);
    }),
    change: (value: T) => act(() => watchers.forEach((callback) => callback(value))),
    answer: (index: number, value: T) =>
      act(async () => {
        reads[index].resolve(value);
      }),
    fail: (index: number, error: Error) =>
      act(async () => {
        reads[index].reject(error);
      }),
  };
}

test("many components share one read and one watcher, and all show each change", async () => {
  const storage = createFakeStorage<{ size: number }>();
  const initial = { size: 1 };
  const useMany = () => Array.from({ length: 100 }, () => useStorageValue(storage, () => initial));
  const first = renderHook(useMany);
  const second = renderHook(useMany);
  await storage.answer(0, { size: 2 });
  expect(storage.getValue).toHaveBeenCalledOnce();
  expect(storage.watch).toHaveBeenCalledOnce();
  storage.change({ size: 3 });
  for (const { result } of [first, second])
    expect(new Set(result.current.map(({ size }) => size))).toEqual(new Set([3]));
  first.unmount();
  expect(storage.watchers.size).toBe(1);
  second.unmount();
  expect(storage.watchers.size).toBe(0);
});

test("a read equal to the value on screen does not render again", async () => {
  const storage = createFakeStorage<{ size: number }>();
  const initial = { size: 1 };
  const render = vi.fn<() => void>();
  const { result } = renderHook(() => {
    render();
    return useStorageValue(storage, () => initial);
  });
  await storage.answer(0, { size: 1 });
  expect(render).toHaveBeenCalledOnce();
  expect(result.current).toBe(initial);
});

test("components keep their own initial value until the saved one arrives", async () => {
  const storage = createFakeStorage<string>();
  const first = renderHook(() => useStorageValue(storage, () => "first"));
  const second = renderHook(() => useStorageValue(storage, () => "second"));
  expect([first.result.current, second.result.current]).toEqual(["first", "second"]);
  // Equal to one of the initial values: the other component still has to change.
  await storage.answer(0, "first");
  expect([first.result.current, second.result.current]).toEqual(["first", "first"]);
});

test("a value changed while nothing was mounted is read on the next mount", async () => {
  const storage = createFakeStorage<number>();
  const before = renderHook(() => useStorageValue(storage, () => 0));
  await storage.answer(0, 1);
  before.unmount();
  const after = renderHook(() => useStorageValue(storage, () => 0));
  expect(after.result.current).toBe(1);
  await storage.answer(1, 2);
  expect(after.result.current).toBe(2);
});

test("a read left over from an earlier mount never replaces a newer value", async () => {
  const storage = createFakeStorage<number>();
  const before = renderHook(() => useStorageValue(storage, () => 0));
  storage.change(5);
  before.unmount();
  const after = renderHook(() => useStorageValue(storage, () => 0));
  await storage.answer(0, 1);
  expect(after.result.current).toBe(5);
  await storage.answer(1, 6);
  expect(after.result.current).toBe(6);
});

test("after a failed read the next component tries again, for every component", async () => {
  vi.mocked(notifyError).mockClear();
  const storage = createFakeStorage<number>();
  const first = renderHook(() => useStorageValue(storage, () => 0));
  await storage.fail(0, new Error("Storage unavailable"));
  const second = renderHook(() => useStorageValue(storage, () => 0));
  await storage.answer(1, 7);
  expect([first.result.current, second.result.current]).toEqual([7, 7]);
  expect(notifyError).toHaveBeenCalledOnce();
});

test("a read that fails after everything unmounted is not reported", async () => {
  vi.mocked(notifyError).mockClear();
  const storage = createFakeStorage<number>();
  renderHook(() => useStorageValue(storage, () => 0)).unmount();
  await storage.fail(0, new Error("Storage unavailable"));
  expect(notifyError).not.toHaveBeenCalled();
});

test("StrictMode's extra mount leaves one watcher and the saved value", async () => {
  const storage = createFakeStorage<number>();
  const { result, unmount } = renderHook(() => useStorageValue(storage, () => 0), { wrapper: StrictMode });
  expect(storage.watchers.size).toBe(1);
  await storage.answer(storage.reads.length - 1, 4);
  expect(result.current).toBe(4);
  unmount();
  expect(storage.watchers.size).toBe(0);
});

test("two storage items stay independent", async () => {
  const one = createFakeStorage<number>();
  const two = createFakeStorage<number>();
  const { result } = renderHook(() => [useStorageValue(one, () => 0), useStorageValue(two, () => 0)]);
  await one.answer(0, 1);
  expect(result.current).toEqual([1, 0]);
  two.change(2);
  expect(result.current).toEqual([1, 2]);
});
