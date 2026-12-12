import { waitFor } from "@testing-library/react";
import { afterEach, expect, test, vi } from "vitest";
import { preferenceDefaults, preferenceStorage } from "~shared/lib/preferences";

vi.mock("./App", () => ({ default: () => <div data-testid="newtab-ready">Ready</div> }));

afterEach(() => {
  vi.useRealTimers();
  vi.doUnmock("./start");
  vi.resetModules();
});

test("mounts the new tab after an initial settings read fails without overwriting saved values", async () => {
  const saved = { ...preferenceDefaults, width: 72 };
  await preferenceStorage.setValue(saved);
  const read = vi.spyOn(preferenceStorage, "getValue").mockRejectedValue(new Error("storage unavailable"));
  const write = vi.spyOn(preferenceStorage, "setValue");
  document.body.innerHTML = '<div id="root"></div>';
  await import("./main");
  await waitFor(() => expect(document.querySelector('[data-testid="newtab-ready"]')).not.toBeNull(), { timeout: 8000 });
  expect(write).not.toHaveBeenCalled();
  read.mockRestore();
  expect(await preferenceStorage.getValue()).toEqual(saved);
});

test("waits for a paint entry before loading the app when PerformanceObserver supports paint", async () => {
  vi.useFakeTimers();
  const loadStart = vi.fn<() => void>();
  vi.doMock("./start", () => {
    loadStart();
    return {};
  });
  let notify: ((list: { getEntries: () => unknown[] }) => void) | undefined;
  const observe = vi.fn<(options: PerformanceObserverInit) => void>();
  const disconnect = vi.fn<() => void>();
  class FakePerformanceObserver {
    static supportedEntryTypes = ["paint"];
    constructor(callback: (list: { getEntries: () => unknown[] }) => void) {
      notify = callback;
    }
    observe = observe;
    disconnect = disconnect;
  }
  vi.stubGlobal("PerformanceObserver", FakePerformanceObserver);

  await import("./main");
  expect(observe).toHaveBeenCalledWith({ type: "paint", buffered: true });
  await vi.advanceTimersByTimeAsync(100);
  expect(loadStart).not.toHaveBeenCalled();

  notify?.({ getEntries: () => [{ name: "first-paint" }] });
  await vi.advanceTimersByTimeAsync(0);
  expect(loadStart).toHaveBeenCalledTimes(1);
  expect(disconnect).toHaveBeenCalledTimes(1);
});

test("loads the app via the fallback timer when no paint entry arrives", async () => {
  vi.useFakeTimers();
  const loadStart = vi.fn<() => void>();
  vi.doMock("./start", () => {
    loadStart();
    return {};
  });
  const disconnect = vi.fn<() => void>();
  class FakePerformanceObserver {
    static supportedEntryTypes = ["paint"];
    observe = vi.fn<(options: PerformanceObserverInit) => void>();
    disconnect = disconnect;
  }
  vi.stubGlobal("PerformanceObserver", FakePerformanceObserver);

  await import("./main");
  await vi.advanceTimersByTimeAsync(149);
  expect(loadStart).not.toHaveBeenCalled();

  await vi.advanceTimersByTimeAsync(1);
  expect(loadStart).toHaveBeenCalledTimes(1);
  expect(disconnect).toHaveBeenCalledTimes(1);
});
