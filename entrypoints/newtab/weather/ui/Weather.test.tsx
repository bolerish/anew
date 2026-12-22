import { act, render } from "@testing-library/react";
import { expect, test, vi } from "vitest";
import { browser } from "wxt/browser";

import { storage } from "#imports";

import { CACHE_MS, loadInitialWeather, weatherSettings } from "../model/weather";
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

const seoul = { name: "Seoul", latitude: 37.57, longitude: 126.98 };

/** Show the saved reading as the page would on a new tab, without fetching a new one. */
async function renderSavedReading(fetchedAt: number) {
  const key = `${seoul.latitude},${seoul.longitude}`;
  await weatherSettings.setValue({ enabled: true, city: seoul });
  await storage.setItem("local:weather:cache", {
    weather: { key, temperature: 4, code: 0, fetchedAt },
    key,
    // A failed refresh is waiting out its delay, so the reading stays as it is.
    retryAt: Date.now() + CACHE_MS,
  });
  await loadInitialWeather();
  const view = render(<Weather />);
  await act(async () => {});
  return view;
}

test("a reading more than an hour old keeps its weather icon and its temperature, with no warning", async () => {
  vi.spyOn(browser.permissions, "getAll").mockResolvedValue({ origins: [], permissions: [] } as never);
  const fresh = await renderSavedReading(Date.now());
  const freshIcon = fresh.container.querySelector("svg")?.outerHTML;
  fresh.unmount();

  const old = await renderSavedReading(Date.now() - CACHE_MS - 1);
  expect(old.container.textContent).toContain("4°C");
  expect(old.container.querySelector("svg")?.outerHTML).toBe(freshIcon);
});
