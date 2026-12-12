import { clamp } from "es-toolkit";
import { useEffect } from "react";
import { z } from "zod";
import { useStorageValue } from "~shared/hooks/useStorageValue";
import { notifyError } from "~shared/lib/notify-error";

import { storage } from "#imports";

import { getMessages } from "../i18n";
import { PREFERENCES_STORAGE_KEY } from "./preference-keys";
import { updateStoredValue } from "./write-lock";

export const languages = { ko: "한국어", en: "English", zh: "中文", ja: "日本語", es: "Español" };
const MOTION_MODES = ["system", "on", "off"] as const;
const SEARCH_ENGINES = ["google", "bing", "duckduckgo", "brave"] as const;
const ENGINE_DISPLAYS = ["logo", "none", "letter"] as const;
/** How long a feed rests before it is fetched again, in minutes. */
export const RSS_INTERVALS = [30, 60, 180, 360, 720] as const;
export const CONTENT_WIDTH = { min: 50, max: 100, default: 85, legacyNarrow: 65 } as const;
/** Where the photo behind the new tab comes from: none, the curated photo of the day, or the user's own image. */
export const WALLPAPER_SOURCES = ["off", "daily", "custom"] as const;
/** How strongly the photo shows over the page color, in percent. */
export const WALLPAPER_OPACITY = { min: 10, max: 100, default: 35 } as const;

export type Language = keyof typeof languages;
export type Preferences = {
  language: Language;
  motion: (typeof MOTION_MODES)[number];
  width: number;
  engine: (typeof SEARCH_ENGINES)[number];
  searchEnabled: boolean;
  folderDividers: boolean;
  engineDisplay: (typeof ENGINE_DISPLAYS)[number];
  rssEnabled: boolean;
  rssInterval: (typeof RSS_INTERVALS)[number];
  /** Whether a GIF in a post moves by itself. If not, it shows its first frame and moves while the post is hovered. */
  rssGifAutoplay: boolean;
  wallpaper: (typeof WALLPAPER_SOURCES)[number];
  /** Percent, from `WALLPAPER_OPACITY.min` to `WALLPAPER_OPACITY.max`. */
  wallpaperOpacity: number;
};
const browserLanguage = navigator.language.split("-")[0];
export const preferenceDefaults: Preferences = {
  language: Object.hasOwn(languages, browserLanguage) ? (browserLanguage as Language) : "en",
  motion: "system",
  width: CONTENT_WIDTH.default,
  engine: "google",
  searchEnabled: true,
  folderDividers: false,
  engineDisplay: "logo",
  rssEnabled: true,
  // Three hours: sites are asked for their posts a few times a day, not every hour.
  rssInterval: 180,
  rssGifAutoplay: false,
  wallpaper: "daily",
  wallpaperOpacity: WALLPAPER_OPACITY.default,
};
export const preferenceStorage = storage.defineItem<Preferences>(PREFERENCES_STORAGE_KEY, {
  fallback: preferenceDefaults,
});
let initialPreferences = preferenceDefaults;
export async function loadInitialPreferences() {
  initialPreferences = sanitizePreferences(await preferenceStorage.getValue());
}
export function getInitialPreferences() {
  return initialPreferences;
}
const contentWidthSchema = z
  .union([
    z.literal("narrow").transform(() => CONTENT_WIDTH.legacyNarrow),
    z.literal("wide").transform(() => CONTENT_WIDTH.max),
    z.number().transform((width) => clamp(width, CONTENT_WIDTH.min, CONTENT_WIDTH.max)),
  ])
  .catch(CONTENT_WIDTH.default);
export const preferencesSchema = z
  .object({
    language: z.enum(["ko", "en", "zh", "ja", "es"]).catch(preferenceDefaults.language),
    motion: z.enum(MOTION_MODES).catch(preferenceDefaults.motion),
    engine: z.enum(SEARCH_ENGINES).catch(preferenceDefaults.engine),
    engineDisplay: z.enum(ENGINE_DISPLAYS).catch(preferenceDefaults.engineDisplay),
    searchEnabled: z.boolean().catch(true),
    folderDividers: z.boolean().catch(false),
    rssEnabled: z.boolean().catch(true),
    rssInterval: z.literal(RSS_INTERVALS).catch(preferenceDefaults.rssInterval),
    rssGifAutoplay: z.boolean().catch(false),
    width: contentWidthSchema,
    wallpaper: z.enum(WALLPAPER_SOURCES).catch(preferenceDefaults.wallpaper),
    wallpaperOpacity: z
      .number()
      .transform((opacity) => clamp(Math.round(opacity), WALLPAPER_OPACITY.min, WALLPAPER_OPACITY.max))
      .catch(WALLPAPER_OPACITY.default),
  })
  .catch(() => ({ ...preferenceDefaults }));

/** Validate persisted settings and migrate the previous named width choices. */
export function sanitizePreferences(value: unknown): Preferences {
  return preferencesSchema.parse(value);
}

export async function updatePreference<K extends keyof Preferences>(key: K, value: Preferences[K]) {
  try {
    await updateStoredValue(preferenceStorage, (current) => sanitizePreferences({ ...current, [key]: value }));
  } catch (error) {
    await notifyError(error);
  }
}
export function usePreferences() {
  return sanitizePreferences(useStorageValue(preferenceStorage, getInitialPreferences));
}
export function useLanguage() {
  return getMessages(usePreferences().language);
}
/** Set the page's `lang` to the chosen language, so screen readers and fonts follow it. */
export function useLanguageSync() {
  const { language } = usePreferences();
  useEffect(() => {
    document.documentElement.lang = language;
  }, [language]);
}
