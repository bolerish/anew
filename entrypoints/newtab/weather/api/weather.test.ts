import { expect, test, vi } from "vitest";
import { browser } from "wxt/browser";

import { searchCities, fetchWeather, fetchCityName, localizeCity } from "./weather";
test("city search rejects HTTP failures without retrying", async () => {
  const fetch = vi.fn<typeof globalThis.fetch>().mockImplementation(async () => new Response("", { status: 503 }));
  vi.stubGlobal("fetch", fetch);
  await expect(searchCities("Seoul", "en")).rejects.toMatchObject({ name: "HTTPError" });
  expect(fetch).toHaveBeenCalledTimes(1);
});
test("city search forwards cancellation to the request", async () => {
  const controller = new AbortController();
  const fetch = vi.fn<typeof globalThis.fetch>().mockImplementation(
    (input) =>
      new Promise((_resolve, reject) => {
        const request = input as Request;
        request.signal.addEventListener("abort", () => reject(request.signal.reason), { once: true });
        controller.abort();
      }),
  );
  vi.stubGlobal("fetch", fetch);
  await expect(searchCities("Seoul", "en", controller.signal)).rejects.toMatchObject({ name: "AbortError" });
  expect((fetch.mock.calls[0][0] as Request).signal.aborted).toBe(true);
});
test("city search skips malformed entries and preserves valid address parts", async () => {
  vi.stubGlobal(
    "fetch",
    vi.fn<typeof fetch>().mockImplementation(async () =>
      Response.json({
        results: [
          null,
          {},
          { name: "Bad", latitude: 91, longitude: 0 },
          { id: 1835848, name: "Seoul", latitude: 37.57, longitude: 126.98, admin1: {}, country: "Korea" },
        ],
      }),
    ),
  );
  expect(await searchCities("Seoul", "en")).toEqual([
    { id: 1835848, name: "Seoul, Korea", latitude: 37.57, longitude: 126.98, language: "en" },
  ]);
});

test("weather rejects invalid responses before caching", async () => {
  vi.stubGlobal(
    "fetch",
    vi
      .fn<typeof fetch>()
      .mockImplementation(async () => Response.json({ current: { temperature_2m: "22", weather_code: 0 } })),
  );
  await expect(fetchWeather({ name: "Seoul", latitude: 37.57, longitude: 126.98 })).rejects.toThrow("Invalid weather");
});

type Place = { id: number; latitude: number; longitude: number; names: Record<string, string[]> };
const seoul: Place = {
  id: 1835848,
  latitude: 37.566,
  longitude: 126.9784,
  names: { en: ["Seoul", "Seoul", "South Korea"], ko: ["서울특별시", "서울특별시", "대한민국"] },
};

// Behaves like Open-Meteo geocoding: search finds a localized name only in its own language (and the English
// name in any language), and `get` returns one place by ID in the requested language.
function stubGeocoding(places: readonly Place[]) {
  function toResult(place: Place, language: string) {
    const [name, admin1, country] = place.names[language] ?? place.names.en;
    return { id: place.id, name, admin1, country, latitude: place.latitude, longitude: place.longitude };
  }
  const fetch = vi.fn<typeof globalThis.fetch>().mockImplementation(async (input) => {
    const url = new URL((input as Request).url);
    const language = url.searchParams.get("language") ?? "en";
    if (url.pathname === "/v1/search") {
      const query = url.searchParams.get("name");
      const results: unknown[] = [];
      for (const place of places) {
        if (place.names[language]?.[0] === query || place.names.en[0] === query)
          results.push(toResult(place, language));
      }
      return Response.json(results.length > 0 ? { results } : { generationtime_ms: 0.1 });
    }
    const place = places.find(({ id }) => String(id) === url.searchParams.get("id"));
    if (url.pathname !== "/v1/get" || !place) {
      return Response.json({ reason: "Location ID not found.", error: true }, { status: 400 });
    }
    return Response.json(toResult(place, language));
  });
  vi.stubGlobal("fetch", fetch);
}

test("language changes rename a saved city by its place ID and keep its coordinates", async () => {
  const { localizeCity } = await import("./weather");
  stubGeocoding([seoul]);
  // Search cannot find this name in any language, so only the saved ID can identify the place.
  const city = { id: 1835848, name: "서울", latitude: 37.5665, longitude: 126.978, language: "ko" };
  expect(await localizeCity(city, "en")).toEqual({ ...city, name: "Seoul, South Korea", language: "en" });
});

test("language changes rename a city saved without a place ID", async () => {
  const { localizeCity } = await import("./weather");
  stubGeocoding([seoul]);
  const city = { name: "서울특별시, 대한민국", latitude: 37.5665, longitude: 126.978, language: "ko" };
  expect(await localizeCity(city, "en")).toEqual({
    ...city,
    id: 1835848,
    name: "Seoul, South Korea",
    language: "en",
  });
  const cityWithoutLanguage = { name: "Seoul, South Korea", latitude: 37.5665, longitude: 126.978 };
  expect(await localizeCity(cityWithoutLanguage, "ko")).toEqual({
    ...cityWithoutLanguage,
    id: 1835848,
    name: "서울특별시, 대한민국",
    language: "ko",
  });
});

test("language changes keep the saved name when the place is missing, far away, or ambiguous", async () => {
  const { localizeCity } = await import("./weather");
  const city = { name: "서울특별시, 대한민국", latitude: 37.5665, longitude: 126.978, language: "ko" };
  stubGeocoding([]);
  expect(await localizeCity(city, "en")).toBeNull();
  stubGeocoding([{ ...seoul, latitude: 0, longitude: 0 }]);
  expect(await localizeCity(city, "en")).toBeNull();
  stubGeocoding([seoul, { ...seoul, id: 1 }]);
  expect(await localizeCity(city, "en")).toBeNull();
});

test("weather rejects non-finite numbers and malformed API containers", async () => {
  const fetch = vi
    .fn<typeof globalThis.fetch>()
    .mockResolvedValue(new Response('{"current":{"temperature_2m":1e999,"weather_code":0}}'));
  vi.stubGlobal("fetch", fetch);
  await expect(fetchWeather({ name: "Seoul", latitude: 37.57, longitude: 126.98 })).rejects.toThrow("Invalid weather");
  fetch.mockResolvedValue(Response.json({ results: "invalid" }));
  expect(await searchCities("Seoul", "en")).toEqual([]);
});

// Firefox 140+ lists the granted data types under `data_collection`; Chrome has no such key.
function grantFirefoxDataCollection(dataTypes: readonly string[]) {
  vi.spyOn(browser.permissions, "getAll").mockResolvedValue({
    origins: [],
    permissions: [],
    data_collection: dataTypes,
  } as never);
}

test("without Firefox location consent no city name or coordinates leave the browser", async () => {
  grantFirefoxDataCollection([]);
  const fetch = vi.fn<typeof globalThis.fetch>().mockImplementation(async () => Response.json({}));
  vi.stubGlobal("fetch", fetch);
  const city = { id: 1835848, name: "Seoul", latitude: 37.57, longitude: 126.98, language: "ko" };
  const consentError = { name: "LocationConsentError" };

  await expect(searchCities("Seoul", "en")).rejects.toMatchObject(consentError);
  await expect(fetchWeather(city)).rejects.toMatchObject(consentError);
  await expect(fetchCityName(city, "en")).rejects.toMatchObject(consentError);
  await expect(localizeCity(city, "en")).rejects.toMatchObject(consentError);
  expect(fetch).not.toHaveBeenCalled();
});

test("with Firefox location consent the weather is fetched", async () => {
  grantFirefoxDataCollection(["locationInfo"]);
  const fetch = vi
    .fn<typeof globalThis.fetch>()
    .mockImplementation(async () => Response.json({ current: { temperature_2m: 22, weather_code: 0 } }));
  vi.stubGlobal("fetch", fetch);

  expect((await fetchWeather({ name: "Seoul", latitude: 37.57, longitude: 126.98 })).temperature).toBe(22);
  expect(fetch).toHaveBeenCalledOnce();
});
