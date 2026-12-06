import { notifyError } from "~shared/lib/notify-error";

import { moveItem as moveBookmarkItem } from "../api/move";
import { deleteItem as deleteBookmarkItem } from "../api/update";
import type { BookmarkItemEntry } from "../lib/item-view";
import { useBookmarkContext } from "./Provider";

/**
 * Deletes a bookmark, or moves it one place within its folder.
 *
 * @param itemEntry The bookmark and its place among the bookmarks of its folder.
 * @returns `deleteItem`, and `moveItem`, which does nothing while searching or at either end of the folder.
 * @example
 * const { deleteItem, moveItem } = useItemActions({ item, itemIndex });
 */
export function useItemActions({ item, itemIndex }: BookmarkItemEntry) {
  const { folders, isSearchActive, onBookmarksChange } = useBookmarkContext();

  function deleteItem() {
    void deleteBookmarkItem(item).catch(notifyError);
  }

  async function moveItem(direction: "down" | "up") {
    if (isSearchActive || item.bookmarkIndex === undefined) {
      return;
    }

    const parentFolder = folders.find((folder) => folder.id === item.parentId);
    const nextItem = parentFolder?.items[itemIndex + (direction === "up" ? -1 : 1)];

    if (!nextItem) {
      return;
    }

    const targetIndex = direction === "up" ? item.bookmarkIndex - 1 : item.bookmarkIndex + 2;

    try {
      await moveBookmarkItem(item, { index: targetIndex, parentId: item.parentId });
      await onBookmarksChange();
    } catch (error) {
      console.error("[newtab:bookmark] failed to move bookmark item", error);
    }
  }

  return { deleteItem, moveItem };
}
