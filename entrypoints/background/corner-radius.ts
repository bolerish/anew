import { storage } from "#imports";

import { APPEARANCE_SETTINGS_STORAGE_KEY, CORNER_RADIUS } from "../newtab/settings/appearance/model/constants";

/**
 * A new installation starts with softly rounded corners. Corners are square when the setting was never saved, so
 * everyone who already has Anew keeps what they know; only the installation itself saves the new value.
 */
export async function roundCornersForNewInstalls(reason: string) {
  if (reason !== "install") return;
  const stored = await storage.getItem<Record<string, unknown>>(APPEARANCE_SETTINGS_STORAGE_KEY);
  if (stored && Object.hasOwn(stored, "cornerRadius")) return;
  await storage.setItem(APPEARANCE_SETTINGS_STORAGE_KEY, { ...stored, cornerRadius: CORNER_RADIUS.newInstall });
}
