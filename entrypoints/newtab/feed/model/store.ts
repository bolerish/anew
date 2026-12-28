import { z } from "zod";
import { notifyError } from "~shared/lib/notify-error";
import { updateStoredValue } from "~shared/lib/write-lock";

import { storage } from "#imports";

import { feedCacheSchema, leftResultsSchema, type FeedCache, type LeftResults } from "./types";

export const feedCacheStorage = storage.defineItem<FeedCache>("local:newtab:feed:cache:v1", { fallback: {} });

export function sanitizeFeedCache(value: unknown): FeedCache {
  return feedCacheSchema.parse(value);
}

/** Written by a page that closes during a refresh, and emptied by the next refresh. */
export const leftResultsStorage = storage.defineItem<LeftResults>("local:newtab:feed:left:v1", { fallback: null });

export function sanitizeLeftResults(value: unknown): LeftResults {
  return leftResultsSchema.parse(value);
}

let initialFeedCache: FeedCache = {};
export function getInitialFeedCache() {
  return initialFeedCache;
}
/** Read ahead of time so the RSS page shows the saved posts at once instead of loading them again. */
export async function loadInitialFeedCache() {
  initialFeedCache = sanitizeFeedCache(await feedCacheStorage.getValue());
}

/** Resolves to whether the change was saved. */
export async function changeFeedCache(change: (current: FeedCache) => FeedCache): Promise<boolean> {
  try {
    await updateStoredValue(feedCacheStorage, (current) => sanitizeFeedCache(change(sanitizeFeedCache(current))));
    return true;
  } catch (error) {
    console.error("[feed] Could not save cached items", error);
    return false;
  }
}

/** Which bookmark folders feed the RSS page, and which of their addresses are switched off. */
export type SourceSettings = {
  /** `null` until the reader has chosen once, so a first-run suggestion is made only once. */
  folderIds: string[] | null;
  disabled: string[];
};
const DEFAULT_SOURCES: SourceSettings = { folderIds: null, disabled: [] };
const sourceSettingsSchema = z
  .object({
    folderIds: z.array(z.string()).nullable().catch(null),
    disabled: z.array(z.string()).catch([]),
  })
  .catch(() => ({ ...DEFAULT_SOURCES }));

export const sourcesStorage = storage.defineItem<SourceSettings>("local:newtab:feed:sources:v1", {
  fallback: DEFAULT_SOURCES,
});

let initialSources: SourceSettings = DEFAULT_SOURCES;
export function getInitialSources() {
  return initialSources;
}
export async function loadInitialSources() {
  initialSources = sanitizeSources(await sourcesStorage.getValue());
}
export function sanitizeSources(value: unknown): SourceSettings {
  return sourceSettingsSchema.parse(value);
}

export async function changeSources(change: (current: SourceSettings) => SourceSettings): Promise<boolean> {
  try {
    await updateStoredValue(sourcesStorage, (current) => sanitizeSources(change(sanitizeSources(current))));
    return true;
  } catch (error) {
    await notifyError(error);
    return false;
  }
}

export function setFolderChosen(settings: SourceSettings, folderId: string, chosen: boolean): SourceSettings {
  const ids = (settings.folderIds ?? []).filter((id) => id !== folderId);
  return { ...settings, folderIds: chosen ? [...ids, folderId] : ids };
}

export function setFeedsDisabled(settings: SourceSettings, keys: readonly string[], disabled: boolean): SourceSettings {
  const changed = new Set(keys);
  const rest = settings.disabled.filter((entry) => !changed.has(entry));
  return { ...settings, disabled: disabled ? [...rest, ...changed] : rest };
}
