import type { BookmarkFolder, InlineEditingBookmark } from "./types";
import type { useEditor } from "./useEditor";

type RowState = {
  activeBookmark: InlineEditingBookmark | null;
  editor: ReturnType<typeof useEditor>;
  folders: readonly BookmarkFolder[];
  isEditMode: boolean;
};

export type RowStore = ReturnType<typeof createRowStore>;

/**
 * Holds the page state that rows look at without rendering again on each change of it: a row subscribes to one
 * answer, such as whether it is highlighted, and its handlers read the rest when they run.
 *
 * @param initial The state of the first render.
 * @returns The store: `getState`, `subscribe`, and `update`, which tells the subscribers.
 * @example
 * const store = createRowStore({ activeBookmark: null, editor, folders, isEditMode: false });
 */
export function createRowStore(initial: RowState) {
  let state = initial;
  const listeners = new Set<() => void>();

  return {
    getState: () => state,
    subscribe(listener: () => void) {
      listeners.add(listener);
      return () => {
        listeners.delete(listener);
      };
    },
    update(next: RowState) {
      state = next;
      for (const listener of listeners) listener();
    },
  };
}
