import type { BookmarkFolder, BookmarkItem, BookmarkSubfolder } from "../model/types";

/**
 * Keeps the objects of the bookmarks and folders that did not change since the last read of the tree, so that only
 * the rows of what changed render again. Every field is compared, including fields added later.
 *
 * @template T A bookmark, a folder, or a folder inside a folder.
 * @param previous The list that is on the page.
 * @param next The list that was just read. It is not mutated.
 * @returns The new list with each unchanged entry taken from `previous`, or `previous` itself when nothing changed.
 * @example
 * const folders = reuseUnchanged(shownFolders, deriveVisibleFolders(tree, locationId));
 */
export function reuseUnchanged<T extends BookmarkFolder | BookmarkSubfolder | BookmarkItem>(
  previous: T[],
  next: T[],
): T[] {
  const previousById = new Map(previous.map((entry) => [entry.id, entry]));
  const result = next.map((entry, index) => {
    const before = previous[index]?.id === entry.id ? previous[index] : previousById.get(entry.id);
    return before ? reuseEntry(before, entry) : entry;
  });
  const isSame = result.length === previous.length && result.every((entry, index) => entry === previous[index]);

  return isSame ? previous : result;
}

function reuseEntry<T extends BookmarkFolder | BookmarkSubfolder | BookmarkItem>(before: T, entry: T): T {
  const candidate =
    "items" in entry && "items" in before
      ? {
          ...entry,
          items: reuseUnchanged(before.items, entry.items),
          subfolders: reuseUnchanged(before.subfolders, entry.subfolders),
        }
      : entry;
  const keys = Object.keys(candidate) as (keyof T)[];
  const isSame =
    keys.length === Object.keys(before).length && keys.every((key) => Object.is(before[key], candidate[key]));

  return isSame ? before : candidate;
}
