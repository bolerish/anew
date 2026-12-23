import { z } from "zod";
import { preferenceStorage, sanitizePreferences } from "~shared/lib/preferences";
import { themeSchema, themeStorage } from "~shared/lib/theme";
import { updateStoredValue } from "~shared/lib/write-lock";

import { hasLocationConsent } from "../../../weather/api/consent";
import { weatherSettings, weatherSettingsSchema } from "../../../weather/model/weather";
import { sanitizeAppearanceSettings } from "../../appearance/model/sanitize";
import { appearanceStorage } from "../../appearance/model/storage";
import { syncAppearanceSettings } from "../../appearance/model/update";
import { dateStorage, sanitizeDateSettings } from "../../format/model/date";
import { sanitizeTimeSettings, timeStorage } from "../../format/model/time";
import { sanitizeShortcutSettings, shortcutStorage } from "../../shortcut/model/shortcut";
import { readBookmarkSettings, readFeedSources, writeBookmarkSettings, writeFeedSources } from "./folder-settings";

export const BACKUP_FORMAT = "anew-settings";
export const BACKUP_VERSION = 1;
/** A settings file is a few hundred bytes; anything this large is not one. */
const MAX_BACKUP_CHARS = 1_000_000;

type Item<T> = { getValue(): Promise<T>; setValue(value: T): Promise<void> };
/** `write` reports the folders it could not find in this browser, if it looks for any. */
type Section = { read(): Promise<unknown>; write(value: unknown): Promise<ReadonlySet<string> | void> };

function section<T>(item: Item<T>, sanitize: (value: unknown) => T): Section {
  return {
    read: async () => sanitize(await item.getValue()),
    write: async (value) => void (await updateStoredValue(item, () => sanitize(value))),
  };
}

/**
 * The settings that travel in a backup. Settings of a bookmark folder (its layout, the folders chosen for RSS) are
 * written by the folder's path, because the same folder has another id in another browser.
 */
const sections: Record<string, Section> = {
  preferences: section(preferenceStorage, sanitizePreferences),
  theme: section(themeStorage, (value) => themeSchema.catch("system").parse(value)),
  appearance: {
    read: async () => sanitizeAppearanceSettings(await appearanceStorage.getValue()),
    // Also applies the style variables, so the page changes at once.
    write: (value) => syncAppearanceSettings(sanitizeAppearanceSettings(value)),
  },
  date: section(dateStorage, sanitizeDateSettings),
  time: section(timeStorage, sanitizeTimeSettings),
  shortcut: section(shortcutStorage, sanitizeShortcutSettings),
  bookmarks: { read: readBookmarkSettings, write: writeBookmarkSettings },
  rss: { read: readFeedSources, write: writeFeedSources },
  weather: {
    read: () => weatherSettings.getValue(),
    write: async (value) => {
      const imported = weatherSettingsSchema.parse(value);
      // Firefox asks for the location consent per browser, so weather that arrives switched on stays off without it.
      const enabled = imported.enabled && (await hasLocationConsent());
      await updateStoredValue(weatherSettings, () => ({ ...imported, enabled }));
    },
  },
};

const backupSchema = z.object({
  format: z.literal(BACKUP_FORMAT),
  version: z.number().int().positive(),
  settings: z.record(z.string(), z.unknown()),
});

/**
 * `invalid`: not a settings file. `newer`: made by a later version. `empty`: a settings file with nothing we know.
 * `partial`: imported, except the settings of folders this browser does not have.
 */
export type ImportResult = "imported" | "partial" | "invalid" | "newer" | "empty";

/**
 * Collect the saved settings into the text of a backup file.
 *
 * @returns JSON text to save as a file.
 */
export async function exportSettings(): Promise<string> {
  const entries = await Promise.all(Object.entries(sections).map(async ([name, { read }]) => [name, await read()]));
  const settings = Object.fromEntries(entries);
  return JSON.stringify(
    { format: BACKUP_FORMAT, version: BACKUP_VERSION, exportedAt: new Date().toISOString(), settings },
    null,
    2,
  );
}

/**
 * Apply the settings of a backup file. Each value is validated like a stored one, and a setting the file leaves out
 * keeps its current value.
 *
 * @param text - The content of the file.
 * @returns What happened; only `imported` and `partial` changed anything.
 * @throws When a setting cannot be saved.
 */
export async function importSettings(text: string): Promise<ImportResult> {
  if (text.length > MAX_BACKUP_CHARS) return "invalid";
  let json: unknown;
  try {
    json = JSON.parse(text);
  } catch {
    return "invalid";
  }
  const parsed = backupSchema.safeParse(json);
  if (!parsed.success) return "invalid";
  if (parsed.data.version > BACKUP_VERSION) return "newer";
  const { settings } = parsed.data;
  const present = Object.entries(sections).filter(([name]) => Object.hasOwn(settings, name));
  if (present.length === 0) return "empty";
  const written = await Promise.all(present.map(([name, { write }]) => write(settings[name])));
  return written.some((missing) => missing && missing.size > 0) ? "partial" : "imported";
}
