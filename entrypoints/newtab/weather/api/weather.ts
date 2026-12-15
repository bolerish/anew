import ky from "ky";
import { z } from "zod";
import { MAX_LATITUDE, MAX_LONGITUDE } from "~shared/lib/geolocation";

import type { City, Weather } from "../model/weather";
import { hasLocationConsent, LocationConsentError } from "./consent";

export const MIN_CITY_QUERY_LENGTH = 2;
const CITY_RESULT_LIMIT = 5;
const LOCATION_MATCH_TOLERANCE_DEGREES = 0.1;
const REQUEST_TIMEOUT_MS = 10_000;
// Every weather request carries a city name or coordinates, so none leaves without the location consent.
const weatherApi = ky.create({
  timeout: REQUEST_TIMEOUT_MS,
  retry: 0,
  hooks: {
    beforeRequest: [
      async () => {
        if (!(await hasLocationConsent())) throw new LocationConsentError();
      },
    ],
  },
});
const locationNameSchema = z.string().trim().min(1);
export const searchCitySchema = z.object({
  id: z.number().int().optional().catch(undefined),
  name: locationNameSchema,
  latitude: z.number().min(-MAX_LATITUDE).max(MAX_LATITUDE),
  longitude: z.number().min(-MAX_LONGITUDE).max(MAX_LONGITUDE),
  admin1: locationNameSchema.optional().catch(undefined),
  country: locationNameSchema.optional().catch(undefined),
});
const citySearchResponseSchema = z.object({ results: z.array(z.unknown()).catch([]) }).catch({ results: [] });
export const weatherResponseSchema = z.object({
  current: z.object({
    temperature_2m: z.number(),
    weather_code: z.number().refine(Number.isInteger),
  }),
});
export const cityNameResponseSchema = z.object({
  city: locationNameSchema.optional().catch(undefined),
  locality: locationNameSchema.optional().catch(undefined),
  principalSubdivision: locationNameSchema.optional().catch(undefined),
  countryName: locationNameSchema.optional().catch(undefined),
});

export async function searchCities(query: string, language: string, signal?: AbortSignal): Promise<City[]> {
  const name = query.trim();
  if (name.length < MIN_CITY_QUERY_LENGTH) return [];
  const data = await weatherApi
    .get("https://geocoding-api.open-meteo.com/v1/search", {
      searchParams: { name, language, count: CITY_RESULT_LIMIT },
      signal,
    })
    .json<unknown>();
  const { results } = citySearchResponseSchema.parse(data);
  const cities: City[] = [];
  for (const result of results) {
    const city = parseCity(result, language);
    if (city) cities.push(city);
  }
  return cities;
}

function parseCity(value: unknown, language: string): City | null {
  const result = searchCitySchema.safeParse(value);
  if (!result.success) return null;
  const { id, name, admin1, country, latitude, longitude } = result.data;
  return { id, name: formatLocationName([name, admin1, country]), latitude, longitude, language };
}

export async function fetchWeather(city: City): Promise<Weather> {
  const data = await weatherApi
    .get("https://api.open-meteo.com/v1/forecast", {
      searchParams: {
        latitude: city.latitude,
        longitude: city.longitude,
        current: "temperature_2m,weather_code",
        forecast_days: 1,
      },
    })
    .json<unknown>();
  const result = weatherResponseSchema.safeParse(data);
  if (!result.success) throw new Error("Invalid weather response", { cause: result.error });
  const { temperature_2m: temperature, weather_code: code } = result.data.current;
  return { key: `${city.latitude},${city.longitude}`, temperature, code, fetchedAt: Date.now() };
}

export async function fetchCityName(
  coordinates: Pick<City, "latitude" | "longitude">,
  language: string,
): Promise<City> {
  const data = await weatherApi
    .get("https://api.bigdatacloud.net/data/reverse-geocode-client", {
      searchParams: {
        latitude: coordinates.latitude,
        longitude: coordinates.longitude,
        localityLanguage: language,
      },
    })
    .json<unknown>();
  const location = cityNameResponseSchema.parse(data);
  const name = location.city ?? location.locality ?? location.principalSubdivision;
  if (!name) throw new Error("City not found");
  return {
    name: formatLocationName([name, location.principalSubdivision, location.countryName]),
    ...coordinates,
    language,
  };
}

function formatLocationName(parts: readonly unknown[]): string {
  const names = new Set<string>();
  for (const part of parts) {
    if (typeof part !== "string") continue;
    const name = part.trim();
    if (name) names.add(name);
  }
  return [...names].join(", ");
}

/**
 * Rename a saved city in another language, keeping its saved coordinates.
 *
 * Open-Meteo search only matches a localized name in the language it is written in, so the place is looked up
 * by its ID and read back in the new language.
 *
 * @param city The saved city.
 * @param language The language to name the city in.
 * @returns The renamed city with its place ID, or `null` when the place cannot be identified.
 * @throws {HTTPError} When a geocoding request fails.
 * @example
 * await localizeCity({ id: 1835848, name: "서울특별시, 대한민국", latitude: 37.57, longitude: 126.98, language: "ko" }, "en");
 * // { id: 1835848, name: "Seoul, South Korea", latitude: 37.57, longitude: 126.98, language: "en" }
 */
export async function localizeCity(city: City, language: string): Promise<City | null> {
  const id = city.id ?? (await findCityId(city, city.language ?? language));
  if (id === undefined) return null;
  const data = await weatherApi
    .get("https://geocoding-api.open-meteo.com/v1/get", { searchParams: { id, language } })
    .json<unknown>();
  const localizedCity = parseCity(data, language);
  if (!localizedCity) return null;
  return { ...city, id, name: localizedCity.name, language };
}

// Cities saved without an ID are searched by name in the language the name is written in.
async function findCityId(city: City, language: string): Promise<number | undefined> {
  const [searchName] = city.name.split(",");
  const cities = await searchCities(searchName, language);
  const matches = cities.filter((candidate) => {
    const latitudeDifference = Math.abs(candidate.latitude - city.latitude);
    const longitudeDifference = Math.abs(candidate.longitude - city.longitude);
    return Math.max(latitudeDifference, longitudeDifference) < LOCATION_MATCH_TOLERANCE_DEGREES;
  });
  return matches.length === 1 ? matches[0].id : undefined;
}
