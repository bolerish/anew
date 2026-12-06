import { act, renderHook, waitFor } from "@testing-library/react";
import { expect, test } from "vitest";
import { Stack } from "~shared/ui/stack/Stack";

import { useSettingsNavigation } from "./useSettingsNavigation";

test("a settings page follows browser back and forward", async () => {
  window.history.replaceState(null, "");
  const { result } = renderHook(() => useSettingsNavigation(), { wrapper: Stack });
  expect(result.current.stack.step).toBe("home");

  await act(async () => result.current.navigate("theme"));
  expect(result.current.stack.step).toBe("theme");
  expect(window.history.state.minSettingsIndex).toBe(1);

  window.history.back();
  await waitFor(() => expect(result.current.stack.step).toBe("home"));
  window.history.forward();
  await waitFor(() => expect(result.current.stack.step).toBe("theme"));
});

test("a history entry without a settings index restores the home page", async () => {
  window.history.replaceState(null, "");
  const { result } = renderHook(() => useSettingsNavigation(), { wrapper: Stack });
  await act(async () => result.current.navigate("rss"));

  window.history.replaceState(null, "");
  act(() => {
    window.dispatchEvent(new PopStateEvent("popstate"));
  });
  await waitFor(() => expect(result.current.stack.step).toBe("home"));
});
