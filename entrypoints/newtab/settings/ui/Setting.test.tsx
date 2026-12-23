import { render, fireEvent, waitFor, within } from "@testing-library/react";
import { expect, test, vi } from "vitest";
import { getMessages } from "~shared/i18n";

import { browser } from "#imports";

import { Setting } from "./Setting";
vi.mock("~shared/lib/preferences", async (importOriginal) => {
  const original = await importOriginal<typeof import("~shared/lib/preferences")>();
  return { ...original, useLanguage: () => getMessages("en") };
});
test("settings detail and update reader restore on browser back/forward", async () => {
  vi.spyOn(browser.runtime, "getManifest").mockReturnValue({ version: "1.2.1", manifest_version: 3, name: "Anew" });
  Object.defineProperty(Element.prototype, "getAnimations", { configurable: true, value: () => [] });
  window.history.replaceState(null, "");
  const { findByRole, queryByRole } = render(<Setting open onOpenChange={vi.fn<() => void>()} />);
  fireEvent.click(await findByRole("button", { name: "Theme" }));
  expect(window.history.state.minSettingsIndex).toBe(1);
  window.history.back();
  await findByRole("button", { name: "Theme" });
  window.history.forward();
  await findByRole("button", { name: "Back to settings" });
  window.history.back();
  fireEvent.click(await findByRole("button", { name: /Update history/ }));
  await findByRole("heading", { name: "Update history", level: 1 });
  window.history.back();
  await waitFor(() => expect(queryByRole("heading", { name: "Update history", level: 1 })).toBeNull());
  window.history.forward();
  await findByRole("heading", { name: "Update history", level: 1 });
  const reader = (await findByRole("heading", { name: "Update history", level: 1 })).closest(
    '[role="dialog"]',
  ) as HTMLElement;
  fireEvent.click(await within(reader).findByRole("button", { name: "Back to settings" }));
  await waitFor(() => expect(queryByRole("heading", { name: "Update history", level: 1 })).toBeNull());
});

test("the entries of each section are in alphabetical order", async () => {
  vi.spyOn(browser.runtime, "getManifest").mockReturnValue({ version: "1.2.1", manifest_version: 3, name: "Anew" });
  Object.defineProperty(Element.prototype, "getAnimations", { configurable: true, value: () => [] });
  window.history.replaceState(null, "");
  const { findByRole, getAllByRole } = render(<Setting open onOpenChange={vi.fn<() => void>()} />);
  await findByRole("button", { name: "Theme" });

  const names = getAllByRole("button").map((button) => button.textContent ?? "");
  const order = (entries: string[]) => entries.map((name) => names.indexOf(name));
  for (const section of [
    ["Font and text size", "Layout", "Theme"],
    ["Date and time", "RSS", "Search", "Weather"],
    ["Language", "Motion"],
  ]) {
    const positions = order(section);
    expect(positions.every((position) => position >= 0)).toBe(true);
    expect(positions).toEqual(positions.toSorted((a, b) => a - b));
  }
  // The backup handles every setting, so it follows the sections, before the update history.
  const backup = names.indexOf("Back up settings");
  expect(backup).toBeGreaterThan(names.indexOf("Motion"));
  expect(backup).toBeLessThan(names.findIndex((name) => name.startsWith("Update history")));
});
