import { PREFERENCES_STORAGE_KEY } from "~shared/lib/preference-keys";

import { storage } from "#imports";

/** Whether `version` ("1.2.1") comes before major.minor. */
function isBefore(version: string, major: number, minor: number): boolean {
  const [currentMajor = 0, currentMinor = 0] = version.split(".").map(Number);
  return currentMajor < major || (currentMajor === major && currentMinor < minor);
}

/**
 * The RSS tab changes the top of the page. Someone who comes from a version without it keeps the page they know
 * until they turn RSS on in the settings; a new installation starts with RSS on.
 */
export async function keepRssOffForUpdaters(reason: string, previousVersion?: string) {
  if (reason !== "update" || !previousVersion || !isBefore(previousVersion, 1, 3)) return;
  const stored = await storage.getItem<Record<string, unknown>>(PREFERENCES_STORAGE_KEY);
  await storage.setItem(PREFERENCES_STORAGE_KEY, { ...stored, rssEnabled: false });
}
