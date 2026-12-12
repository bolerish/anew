import { PREFERENCES_STORAGE_KEY } from "~shared/lib/preference-keys";

import { storage } from "#imports";

import { isBefore } from "./version";

/**
 * The wallpaper changes how the whole page looks. Someone who comes from a version without it keeps the page
 * they know until they choose a wallpaper in the settings; a new installation starts with the daily photo.
 */
export async function keepWallpaperOffForUpdaters(reason: string, previousVersion?: string) {
  if (reason !== "update" || !previousVersion || !isBefore(previousVersion, 1, 4)) return;
  const stored = await storage.getItem<Record<string, unknown>>(PREFERENCES_STORAGE_KEY);
  await storage.setItem(PREFERENCES_STORAGE_KEY, { ...stored, wallpaper: "off" });
}
