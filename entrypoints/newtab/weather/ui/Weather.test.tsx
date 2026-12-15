import { act, render } from "@testing-library/react";
import { expect, test, vi } from "vitest";
import { browser } from "wxt/browser";

import { loadInitialWeather, weatherSettings } from "../model/weather";
import { Weather } from "./Weather";

test("after Firefox location consent is revoked the weather widget disappears and sends nothing", async () => {
  // Weather was on, then the user turned off location sharing for Anew in about:addons.
  await weatherSettings.setValue({ enabled: true, city: { name: "Seoul", latitude: 37.57, longitude: 126.98 } });
  vi.spyOn(browser.permissions, "getAll").mockResolvedValue({
    origins: [],
    permissions: [],
    data_collection: [],
  } as never);
  const fetch = vi.fn<typeof globalThis.fetch>();
  vi.stubGlobal("fetch", fetch);

  await loadInitialWeather();
  const { container } = render(<Weather />);
  await act(async () => {});

  expect(container.textContent).toBe("");
  expect(fetch).not.toHaveBeenCalled();
  expect((await weatherSettings.getValue()).enabled).toBe(false);
});
