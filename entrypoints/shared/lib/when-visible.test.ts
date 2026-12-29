import { expect, test, vi } from "vitest";

import { setTabHidden } from "~/tests/visibility";

import { cancelWhenVisible, whenVisible } from "./when-visible";

test("runs at once in a visible tab, and once on return in a hidden one", () => {
  const run = vi.fn<() => void>();
  whenVisible(run);
  expect(run).toHaveBeenCalledTimes(1);

  setTabHidden(true);
  whenVisible(run);
  whenVisible(run);
  expect(run).toHaveBeenCalledTimes(1);
  setTabHidden(false);
  expect(run).toHaveBeenCalledTimes(2);

  setTabHidden(true);
  setTabHidden(false);
  expect(run).toHaveBeenCalledTimes(2);
});

test("a function that throws is reported and does not stop the others", () => {
  const report = vi.fn<(error: unknown) => void>();
  vi.stubGlobal("reportError", report);
  const error = new Error("broken");
  const after = vi.fn<() => void>();
  setTabHidden(true);
  whenVisible(() => {
    throw error;
  });
  whenVisible(after);
  setTabHidden(false);
  expect(report).toHaveBeenCalledWith(error);
  expect(after).toHaveBeenCalledOnce();
});

test("a function can cancel one that waits behind it, and add one that runs at once", () => {
  const cancelled = vi.fn<() => void>();
  const added = vi.fn<() => void>();
  setTabHidden(true);
  whenVisible(() => {
    cancelWhenVisible(cancelled);
    whenVisible(added);
  });
  whenVisible(cancelled);
  setTabHidden(false);
  expect(cancelled).not.toHaveBeenCalled();
  expect(added).toHaveBeenCalledOnce();
});
