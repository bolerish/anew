import ky from "ky";
import { z } from "zod";

/**
 * The curated photos. The page has no host permission for this address, so the server must answer with
 * `Access-Control-Allow-Origin: *`.
 */
export const WALLPAPER_LIST_URL = "https://bolerish.com/anew/wallpapers.json";
const REQUEST_TIMEOUT_MS = 10_000;

// Normalized through `URL`, which percent-encodes quotes and spaces, so the address is safe to hand to the page.
const httpsUrl = z.url({ protocol: /^https$/ }).transform((url) => new URL(url).href);
export const photoSchema = z.object({
  id: z.string().min(1),
  url: httpsUrl,
  author: z.string().trim().min(1),
  authorUrl: httpsUrl,
  sourceUrl: httpsUrl,
});
/** One photo of the curated list, with the credit shown in the settings. Every address is https. */
export type Photo = z.output<typeof photoSchema>;
const listSchema = z.object({ version: z.literal(1), photos: z.array(z.unknown()) });

/**
 * Read the curated list, keeping the photos that are complete and served over https.
 *
 * @param value - The parsed JSON body of the list.
 * @returns The valid photos, in the order of the list. Invalid entries are left out.
 * @throws {Error} When the body is not a version 1 list.
 * @example
 * parseWallpaperList({ version: 1, photos: [photo, { id: "broken" }] }); // [photo]
 */
export function parseWallpaperList(value: unknown): Photo[] {
  const list = listSchema.safeParse(value);
  if (!list.success) throw new Error("Invalid wallpaper list", { cause: list.error });
  const photos: Photo[] = [];
  for (const entry of list.data.photos) {
    const photo = photoSchema.safeParse(entry);
    if (photo.success) photos.push(photo.data);
  }
  return photos;
}

/**
 * Download the curated list once, without retrying.
 *
 * @returns The valid photos of the list.
 * @throws {Error} When the request fails, times out, is blocked by CORS, or the body is not a version 1 list.
 * @example
 * const photos = await fetchWallpaperList();
 */
export async function fetchWallpaperList(): Promise<Photo[]> {
  const body = await ky.get(WALLPAPER_LIST_URL, { timeout: REQUEST_TIMEOUT_MS, retry: 0 }).json<unknown>();
  return parseWallpaperList(body);
}
