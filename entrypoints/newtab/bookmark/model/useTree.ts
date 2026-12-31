import { useCallback, useEffect, useState } from "react";
import { browser } from "wxt/browser";
import { cancelWhenVisible, whenVisible } from "~shared/lib/when-visible";

import { useEditSession } from "./edit-session";
import type { BookmarkTreeNode } from "./types";

let initialTree: BookmarkTreeNode[] | undefined;
/** Bookmarks changed after `initialTree` was read, so a component that mounts now has to read them again. */
let isInitialTreeOld = false;
function markInitialTreeOld() {
  isInitialTreeOld = true;
}
export async function loadInitialBookmarkTree() {
  isInitialTreeOld = false;
  // Before the read: the page may wait for another tab's save before it renders, and that save changes bookmarks.
  listenForBookmarkChanges(markInitialTreeOld);
  initialTree = await browser.bookmarks.getTree();
}
export function useTree() {
  const session = useEditSession();
  const [bookmarkTree, setBookmarkTree] = useState<BookmarkTreeNode[]>(() => initialTree ?? []);

  const loadBookmarks = useCallback(async () => {
    const bookmarkTree = await browser.bookmarks.getTree();
    setBookmarkTree(bookmarkTree);
  }, []);

  useEffect(() => {
    let isReading = false;
    let changedWhileReading = false;
    // An import, a sync or a bulk delete reports each bookmark separately. One read shows all changes made before it.
    function load() {
      if (isReading) {
        changedWhileReading = true;
        return;
      }
      isReading = true;
      changedWhileReading = false;
      void loadBookmarks()
        .catch((error) => console.error("[bookmark] Could not read the bookmarks", error))
        .finally(() => {
          isReading = false;
          if (changedWhileReading) whenVisible(load);
        });
    }

    if (!initialTree || isInitialTreeOld) load();
    const stopListening = listenForBookmarkChanges(() => whenVisible(load));

    return () => {
      changedWhileReading = false;
      cancelWhenVisible(load);
      stopListening();
    };
  }, [loadBookmarks]);

  return {
    bookmarkTree: session.draft?.tree ?? bookmarkTree,
    loadBookmarks,
  };
}

/** Call `listener` after every bookmark change, in this tab or elsewhere. Returns a function that stops it. */
function listenForBookmarkChanges(listener: () => void) {
  const { onCreated, onRemoved, onChanged, onMoved, onChildrenReordered } = browser.bookmarks;
  onCreated.addListener(listener);
  onRemoved.addListener(listener);
  onChanged.addListener(listener);
  onMoved.addListener(listener);
  // Chrome only. Firefox reports a reorder through `onMoved`.
  onChildrenReordered?.addListener(listener);

  return () => {
    onCreated.removeListener(listener);
    onRemoved.removeListener(listener);
    onChanged.removeListener(listener);
    onMoved.removeListener(listener);
    onChildrenReordered?.removeListener(listener);
  };
}
