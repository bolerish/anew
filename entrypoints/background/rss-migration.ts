import { PREFERENCES_STORAGE_KEY } from "~shared/lib/preference-keys";

import { storage } from "#imports";

import { isBefore } from "./version";

/**
 * The RSS tab changes the top of the page. Someone who comes from a version without it keeps the page they know
 * until they turn RSS on in the settings; a new installation starts with RSS on.
 */
export async function keepRssOffForUpdaters(reason: string, previousVersion?: string) {
  if (reason !== "update" || !previousVersion || !isBefore(previousVersion, 1, 3)) return;
  const stored = await storage.getItem<Record<string, unknown>>(PREFERENCES_STORAGE_KEY);
  await storage.setItem(PREFERENCES_STORAGE_KEY, { ...stored, rssEnabled: false });
}
