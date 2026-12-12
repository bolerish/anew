const DAY_MS = 24 * 60 * 60 * 1000;

/**
 * Pick the photo for the user's local calendar day. Everyone on the same day sees the same photo, and the
 * choice needs nothing stored: it is the number of days since 1970-01-01, taken around the list.
 *
 * @template T - A photo of the list.
 * @param photos - The curated list, in its published order.
 * @param date - Any moment of the day; only its local year, month, and date count.
 * @returns The photo of that day, or `null` when the list is empty.
 * @example
 * pickPhotoOfTheDay(["a", "b", "c"], new Date(1970, 0, 2)); // "b"
 */
export function pickPhotoOfTheDay<T>(photos: readonly T[], date: Date): T | null {
  if (photos.length === 0) return null;
  const day = Date.UTC(date.getFullYear(), date.getMonth(), date.getDate()) / DAY_MS;
  // `at` counts from the end for a negative index, so a clock set before 1970 still picks a photo.
  return photos.at(day % photos.length) ?? null;
}
