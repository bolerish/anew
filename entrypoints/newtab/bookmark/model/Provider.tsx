import {
  createContext,
  useContext,
  useLayoutEffect,
  useMemo,
  useState,
  useSyncExternalStore,
  type ReactNode,
} from "react";

import { createRowStore, type RowStore } from "./row-store";
import type { BookmarkFolder, BookmarkIconDisplayMode, InlineEditingBookmark } from "./types";
import { useEditor } from "./useEditor";

/** What the page's folders and rows share. It stays the same while the user types, moves the highlight, or bookmarks change. */
export type BookmarkContextValue = {
  onBookmarksChange: () => Promise<void>;
  isEditMode: boolean;
  bookmarkIconMode: BookmarkIconDisplayMode;
  folderDisplays?: import("../../settings/bookmark/model/schema").BookmarkSettings["folderDisplays"];
  folderViews: Record<string, "list" | "icons">;
  defaultView: "list" | "icons";
  rowStore: RowStore;
};

/** What changes with each typed letter and each arrow key. Rows do not read it: each would render again every time. */
export type BookmarkInteractionValue = {
  activeBookmark: InlineEditingBookmark | null;
  editor: ReturnType<typeof useEditor>;
  setActiveBookmark: (bookmark: InlineEditingBookmark | null) => void;
};

type BookmarkProviderProps = Omit<BookmarkContextValue, "rowStore"> & {
  children: ReactNode;
  folders: BookmarkFolder[];
};

const BookmarkContext = createContext<BookmarkContextValue | null>(null);
const BookmarkInteractionContext = createContext<BookmarkInteractionValue | null>(null);

export function BookmarkProvider({
  bookmarkIconMode,
  folderDisplays,
  folderViews,
  defaultView,
  children,
  folders,
  isEditMode,
  onBookmarksChange,
}: BookmarkProviderProps) {
  const editor = useEditor();
  const [activeBookmark, setActiveBookmark] = useState<InlineEditingBookmark | null>(null);
  const [rowStore] = useState(() => createRowStore({ activeBookmark, editor, folders }));
  // Before the browser paints, so the rows and the open form change in the same frame.
  useLayoutEffect(
    () => rowStore.update({ activeBookmark, editor, folders }),
    [rowStore, activeBookmark, editor, folders],
  );

  const value = useMemo(
    () => ({ bookmarkIconMode, folderDisplays, folderViews, defaultView, onBookmarksChange, isEditMode, rowStore }),
    [bookmarkIconMode, folderDisplays, folderViews, defaultView, onBookmarksChange, isEditMode, rowStore],
  );
  const interaction = useMemo(() => ({ activeBookmark, editor, setActiveBookmark }), [activeBookmark, editor]);

  return (
    <BookmarkContext.Provider value={value}>
      <BookmarkInteractionContext.Provider value={interaction}>{children}</BookmarkInteractionContext.Provider>
    </BookmarkContext.Provider>
  );
}

export function useBookmarkContext(): BookmarkContextValue {
  const context = useContext(BookmarkContext);

  if (!context) {
    throw new Error("useBookmarkContext must be used within BookmarkProvider");
  }

  return context;
}

export function useBookmarkInteraction(): BookmarkInteractionValue {
  const context = useContext(BookmarkInteractionContext);

  if (!context) {
    throw new Error("useBookmarkInteraction must be used within BookmarkProvider");
  }

  return context;
}

/**
 * Whether the keyboard highlight is on a bookmark. The caller renders again only when the answer changes.
 *
 * @param itemId The bookmark's id.
 * @returns True while the bookmark is highlighted.
 * @example
 * const isActive = useIsActiveItem(item.id);
 */
export function useIsActiveItem(itemId: string): boolean {
  const { rowStore } = useBookmarkContext();
  return useSyncExternalStore(rowStore.subscribe, () => {
    const { activeBookmark } = rowStore.getState();
    return activeBookmark?.kind === "item" && activeBookmark.id === itemId;
  });
}

/**
 * Whether a bookmark or a folder is being edited in place. The caller renders again only when the answer changes.
 *
 * @param kind What the id belongs to.
 * @param id The bookmark's or folder's id.
 * @returns True while its form is open.
 * @example
 * const isEditing = useIsEditing("folder", folder.id);
 */
export function useIsEditing(kind: InlineEditingBookmark["kind"], id: string): boolean {
  const { rowStore } = useBookmarkContext();
  return useSyncExternalStore(rowStore.subscribe, () => {
    const { inlineEditingBookmark } = rowStore.getState().editor;
    return inlineEditingBookmark?.kind === kind && inlineEditingBookmark.id === id;
  });
}
