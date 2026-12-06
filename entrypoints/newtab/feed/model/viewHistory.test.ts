import { act, renderHook, waitFor } from "@testing-library/react";
import { expect, test } from "vitest";

import { viewStorage, type View } from "./view";
import { useViewHistory } from "./viewHistory";

test("switching the view is a history step that back and forward follow", async () => {
  window.history.replaceState(null, "");
  await viewStorage.setValue("bookmarks");
  const { result, rerender } = renderHook(({ view }: { view: View }) => useViewHistory(view), {
    initialProps: { view: "bookmarks" as View },
  });
  expect(window.history.state).toEqual({ view: "bookmarks" });

  act(() => result.current("feeds"));
  rerender({ view: "feeds" });
  expect(window.history.state).toEqual({ view: "feeds" });
  expect(await viewStorage.getValue()).toBe("feeds");

  act(() => window.history.back());
  await waitFor(async () => expect(await viewStorage.getValue()).toBe("bookmarks"));
  rerender({ view: "bookmarks" });

  act(() => window.history.forward());
  await waitFor(async () => expect(await viewStorage.getValue()).toBe("feeds"));
});

test("choosing the view that is already shown adds no history step", () => {
  window.history.replaceState(null, "");
  const before = window.history.length;
  const { result } = renderHook(() => useViewHistory("feeds"));
  act(() => result.current("feeds"));
  expect(window.history.length).toBe(before);
});
