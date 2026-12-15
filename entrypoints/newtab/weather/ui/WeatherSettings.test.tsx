import { act, render, fireEvent, waitFor } from "@testing-library/react";
import { expect, test, vi } from "vitest";
import { browser } from "wxt/browser";
import { preferenceStorage, preferenceDefaults } from "~shared/lib/preferences";

import { fetchCurrentCity } from "../api/location";
import { weatherSettings } from "../model/weather";
import { WeatherSettings } from "./WeatherSettings";

vi.mock("../api/location", () => ({ fetchCurrentCity: vi.fn<() => Promise<never>>() }));

test("GPS failure stays next to the input and permits retry", async () => {
  await preferenceStorage.setValue({ ...preferenceDefaults, language: "en" });
  await weatherSettings.setValue({ enabled: true, city: null });
  vi.mocked(fetchCurrentCity).mockRejectedValueOnce({ code: 3 });
  const { findByRole } = render(<WeatherSettings />);
  const gps = await findByRole("button", { name: "Use current location" });
  fireEvent.click(gps);
  const error = await findByRole("alert");
  expect(error.textContent).toMatch(/timed out/i);
  expect(gps.hasAttribute("disabled")).toBe(false);
});

// Firefox 140+ lists the granted data types under `data_collection`; Chrome has no such key.
function grantFirefoxDataCollection(dataTypes: readonly string[]) {
  vi.spyOn(browser.permissions, "getAll").mockResolvedValue({
    origins: [],
    permissions: [],
    data_collection: dataTypes,
  } as never);
}

async function turnWeatherOn() {
  await preferenceStorage.setValue({ ...preferenceDefaults, language: "en" });
  const view = render(<WeatherSettings />);
  const weatherSwitch = await view.findByRole("switch", { name: "Weather" });
  await act(async () => {});
  fireEvent.click(weatherSwitch);
  return { ...view, weatherSwitch };
}

test("in Chrome the weather switch turns on without asking for consent", async () => {
  const request = vi.spyOn(browser.permissions, "request");

  await turnWeatherOn();

  await waitFor(async () => expect((await weatherSettings.getValue()).enabled).toBe(true));
  expect(request).not.toHaveBeenCalled();
});

test("in Firefox the weather switch asks to share the location and turns on when allowed", async () => {
  grantFirefoxDataCollection([]);
  const request = vi.spyOn(browser.permissions, "request").mockResolvedValue(true as never);

  await turnWeatherOn();

  expect(request).toHaveBeenCalledWith({ data_collection: ["locationInfo"] });
  await waitFor(async () => expect((await weatherSettings.getValue()).enabled).toBe(true));
});

test("in Firefox declining consent keeps weather off, says why, and sends nothing", async () => {
  grantFirefoxDataCollection([]);
  vi.spyOn(browser.permissions, "request").mockResolvedValue(false as never);
  const fetch = vi.fn<typeof globalThis.fetch>();
  vi.stubGlobal("fetch", fetch);

  const { findByRole, weatherSwitch } = await turnWeatherOn();

  expect((await findByRole("alert")).textContent).toMatch(/permission.+Open-Meteo/i);
  expect(weatherSwitch.getAttribute("aria-checked")).toBe("false");
  expect((await weatherSettings.getValue()).enabled).toBe(false);
  expect(fetch).not.toHaveBeenCalled();
});
