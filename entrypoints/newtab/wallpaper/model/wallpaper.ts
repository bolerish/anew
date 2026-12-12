import { z } from "zod";
import { validateStorage } from "~shared/lib/validated-storage";

import { storage } from "#imports";

import { fetchWallpaperList, photoSchema, type Photo } from "../api/list";
import { encodeWallpaper } from "../lib/image";

/** How long the curated list is kept before it is asked for again. */
export const LIST_REFETCH_MS = 24 * 60 * 60 * 1000;
/** How long to wait after a list that never loaded, so a list published later, or a first try offline, is not missed. */
export const EMPTY_LIST_RETRY_MS = 60 * 60 * 1000;

/** The last curated list, and when it was last asked for, whether or not that worked. */
type ListCache = { photos: Photo[]; fetchedAt: number };
const EMPTY_CACHE: ListCache = { photos: [], fetchedAt: 0 };
const listCacheSchema = z
  .object({ photos: z.array(photoSchema).catch([]), fetchedAt: z.number().nonnegative().catch(0) })
  .catch(() => ({ ...EMPTY_CACHE }));
const listCache = validateStorage(
  storage.defineItem<ListCache>("local:newtab:wallpaper:list:v1", { fallback: EMPTY_CACHE }),
  listCacheSchema,
);

/** The user's own image as a JPEG data URL, kept apart from the preferences because it is large. */
export const customImageStorage = validateStorage(
  storage.defineItem<string | null>("local:newtab:wallpaper:custom:v1", { fallback: null }),
  z.string().startsWith("data:image/").nullable().catch(null),
);

/**
 * The curated photos, from the saved list when it was asked for in the last 24 hours, otherwise from the
 * server. Open tabs share one request. Any failure (offline, missing list, CORS, bad JSON) keeps the saved
 * photos and waits another 24 hours, so the page never shows an error for a decoration. With no saved photos
 * there is nothing to protect, so it waits only an hour.
 *
 * @returns The curated photos; empty when none was ever loaded.
 * @example
 * const photo = pickPhotoOfTheDay(await loadWallpaperList(), new Date());
 */
export async function loadWallpaperList(): Promise<Photo[]> {
  return await navigator.locks.request("min-wallpaper", async () => {
    const saved = await listCache.getValue();
    const now = Date.now();
    const age = now - saved.fetchedAt;
    const wait = saved.photos.length > 0 ? LIST_REFETCH_MS : EMPTY_LIST_RETRY_MS;
    if (age >= 0 && age < wait) return saved.photos;
    // Record the attempt first, so a failing server is asked once a day (once an hour with no photos), not on every new tab.
    await listCache.setValue({ photos: saved.photos, fetchedAt: now });
    try {
      const photos = await fetchWallpaperList();
      await listCache.setValue({ photos, fetchedAt: now });
      return photos;
    } catch {
      return saved.photos;
    }
  });
}

/** Why an image the user picked was not used. Each is also the key of its message. */
export type CustomImageError = "notImage" | "unreadable" | "saveFailed";

/**
 * Scale the picked image down and save it as the user's wallpaper. On any error the previous image stays.
 *
 * @param file - The file the user picked.
 * @returns `null` once saved, or why it was not.
 * @example
 * const error = await saveCustomImage(input.files[0]);
 */
export async function saveCustomImage(file: File): Promise<CustomImageError | null> {
  if (!file.type.startsWith("image/")) return "notImage";
  let dataUrl: string;
  try {
    dataUrl = await encodeWallpaper(file);
  } catch {
    return "unreadable";
  }
  try {
    await customImageStorage.setValue(dataUrl);
    return null;
  } catch {
    return "saveFailed";
  }
}

/** Forget the user's own image. The "My image" choice then shows no wallpaper until another is picked. */
export function removeCustomImage(): Promise<void> {
  return customImageStorage.setValue(null);
}
