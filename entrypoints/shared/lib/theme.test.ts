import { darkColorTheme, lightColorTheme } from "@bolerish/tokens/themes.stylex";
import * as stylex from "@stylexjs/stylex";
import { act, renderHook, waitFor } from "@testing-library/react";
import { expect, test, vi } from "vitest";
import { storage } from "wxt/utils/storage";

import { setTabHidden } from "~/tests/visibility";

import { initializeTheme, useThemeSync } from "./theme";
test("saved and system themes replace root classes and preserve unrelated classes", async () => {
  document.documentElement.classList.add("app");
  await storage.setItem("local:newtab:theme-mode", "dark");
  await initializeTheme();
  const dark = stylex.props(darkColorTheme).className!.split(" ");
  expect(dark.every((name) => document.documentElement.classList.contains(name))).toBe(true);
  const { unmount } = renderHook(() => useThemeSync());
  await act(async () => storage.setItem("local:newtab:theme-mode", "light"));
  await waitFor(() => expect(document.documentElement.style.colorScheme).toBe("light"));
  expect(
    stylex
      .props(lightColorTheme)
      .className!.split(" ")
      .every((name) => document.documentElement.classList.contains(name)),
  ).toBe(true);
  const light = stylex.props(lightColorTheme).className!.split(" ");
  expect(
    dark.filter((name) => !light.includes(name)).some((name) => document.documentElement.classList.contains(name)),
  ).toBe(false);
  unmount();
  expect(document.documentElement.classList.contains("app")).toBe(true);
  vi.stubGlobal(
    "matchMedia",
    vi.fn(() => ({ matches: true, addEventListener: vi.fn<() => void>(), removeEventListener: vi.fn<() => void>() })),
  );
  await storage.setItem("local:newtab:theme-mode", "system");
  await initializeTheme();
  expect(document.documentElement.style.colorScheme).toBe("dark");
});

test("a hidden tab that still has the old theme does not cache it when the system colors change", async () => {
  // The next new tab paints the cached theme first, so an old one there would flash.
  const cached = () => localStorage.getItem("newtab:theme-mode:cache");
  const media = Object.assign(new EventTarget(), { matches: false });
  vi.stubGlobal("matchMedia", () => media);
  await storage.setItem("local:newtab:theme-mode", "system");
  await initializeTheme();
  renderHook(() => useThemeSync());
  await act(async () => {});

  setTabHidden(true);
  await act(async () => storage.setItem("local:newtab:theme-mode", "light"));
  localStorage.setItem("newtab:theme-mode:cache", "light"); // By the tab in front.
  media.matches = true;
  act(() => void media.dispatchEvent(new Event("change")));
  expect(cached()).toBe("light");

  setTabHidden(false);
  expect(document.documentElement.style.colorScheme).toBe("light");
});
