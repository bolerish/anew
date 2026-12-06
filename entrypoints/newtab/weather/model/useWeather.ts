import { useEffect, useState } from "react";
import type { Language } from "~shared/lib/preferences";
import { updateStoredValue } from "~shared/lib/write-lock";

import { localizeCity } from "../api/weather";
import {
  getInitialWeather,
  weatherSettings,
  loadWeather,
  type City,
  type Weather,
  type WeatherSettings,
} from "./weather";

export function useWeather(settings: WeatherSettings, language: Language) {
  // The last reading is shown at once, even when it is old, and replaced when a new one arrives. A new tab
  // starts out loading, so it never flashes an error before the first answer.
  const [data, setData] = useState<Weather | null>(getInitialWeather);
  const [loading, setLoading] = useState(() => settings.enabled && settings.city !== null);
  useEffect(() => {
    const city = settings.city;
    if (!settings.enabled || !city || city.language === language) return;
    let active = true;
    async function updateCityName(savedCity: City) {
      try {
        const localizedCity = await localizeCity(savedCity, language);
        if (!active || !localizedCity) return;

        await updateStoredValue(weatherSettings, (currentSettings) => {
          const currentCity = currentSettings.city;
          if (
            !active ||
            !currentCity ||
            currentCity.name !== savedCity.name ||
            currentCity.latitude !== savedCity.latitude ||
            currentCity.longitude !== savedCity.longitude
          )
            return currentSettings;
          return { ...currentSettings, city: localizedCity };
        });
      } catch {
        // Keep the saved name when lookup or persistence fails.
      }
    }

    void updateCityName(city);
    return () => {
      active = false;
    };
  }, [settings.enabled, settings.city, language]);
  useEffect(() => {
    let active = true;
    if (!settings.enabled || !settings.city) {
      setData(null);
      setLoading(false);
      return;
    }
    setLoading(true);
    void loadWeather()
      .then((result) => {
        if (active) setData(result);
      })
      .catch(() => {})
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [settings.enabled, settings.city]);
  return { data, loading };
}
