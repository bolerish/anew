import { renderHook } from "@testing-library/react";
import { expect, test, vi } from "vitest";

import { useWeather } from "./useWeather";
import { getInitialWeather, type Weather, type WeatherSettings } from "./weather";

vi.mock("./weather", async (importOriginal) => {
  const original = await importOriginal<typeof import("./weather")>();
  return { ...original, getInitialWeather: vi.fn<() => Weather | null>(), loadWeather: () => new Promise(() => {}) };
});

const settings: WeatherSettings = {
  enabled: true,
  city: { name: "Seoul", latitude: 37.5, longitude: 127, language: "en" },
};
const saved: Weather = { key: "37.5,127", temperature: 10, code: 3, fetchedAt: 1 };

test("a new tab starts with the last reading while the new one is on its way", () => {
  vi.mocked(getInitialWeather).mockReturnValue(saved);
  const { result } = renderHook(() => useWeather(settings, "en"));

  expect(result.current.data).toEqual(saved);
  expect(result.current.loading).toBe(true);
});

test("without a last reading it starts out loading, not failed", () => {
  vi.mocked(getInitialWeather).mockReturnValue(null);
  const { result } = renderHook(() => useWeather(settings, "en"));

  expect(result.current.data).toBeNull();
  expect(result.current.loading).toBe(true);
});

test("with the weather switched off there is nothing to load", () => {
  vi.mocked(getInitialWeather).mockReturnValue(saved);
  const { result } = renderHook(() => useWeather({ enabled: false, city: null }, "en"));

  expect(result.current.loading).toBe(false);
});
