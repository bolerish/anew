import { isEqual } from "es-toolkit";
import {
  createContext,
  useContext,
  useEffectEvent,
  useLayoutEffect,
  useMemo,
  useRef,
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
  isEditMode: boolean;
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
  const [rowStore] = useState(() => createRowStore({ activeBookmark, editor, folders, isEditMode }));
  // Before the browser paints, so the rows and the open form change in the same frame.
  useLayoutEffect(
    () => rowStore.update({ activeBookmark, editor, folders, isEditMode }),
    [rowStore, activeBookmark, editor, folders, isEditMode],
  );

  // An edit session works on a copy of the settings. An equal copy must not render every row again.
  const shownDisplays = useKeepEqual(folderDisplays);
  const shownViews = useKeepEqual(folderViews);
  const value = useMemo(
    () => ({
      bookmarkIconMode,
      folderDisplays: shownDisplays,
      folderViews: shownViews,
      defaultView,
      onBookmarksChange,
      rowStore,
    }),
    [bookmarkIconMode, shownDisplays, shownViews, defaultView, onBookmarksChange, rowStore],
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

/** Returns the value of the last render for as long as the new one has the same content. */
function useKeepEqual<T>(value: T): T {
  const [kept, setKept] = useState(value);
  if (kept === value || isEqual(kept, value)) return kept;
  setKept(value);
  return value;
}

/**
 * Whether bookmarks are being edited. The caller renders again when that changes, so a row does not use it: there are
 * too many of them. A row's handlers read `rowStore` when they run, and its style follows `data-bookmark-editing`.
 *
 * @returns True while the page is in edit mode. False while the edits are saved.
 * @example
 * const isEditMode = useIsEditMode();
 */
export function useIsEditMode(): boolean {
  const { rowStore } = useBookmarkContext();
  return useSyncExternalStore(rowStore.subscribe, () => rowStore.getState().isEditMode);
}

/**
 * Drops what the user had not finished when edit mode starts or ends, such as an open form or a resize. The page
 * stays mounted, so it would otherwise be written to the other side: to the browser instead of the draft, or back.
 *
 * @param reset Closes or cancels it. Runs before the browser paints.
 * @example
 * useResetOnEditModeChange(form.closeForm);
 */
export function useResetOnEditModeChange(reset: () => void) {
  const isEditMode = useIsEditMode();
  const lastEditMode = useRef(isEditMode);
  const handleChange = useEffectEvent(reset);
  useLayoutEffect(() => {
    if (lastEditMode.current === isEditMode) return;
    lastEditMode.current = isEditMode;
    handleChange();
  }, [isEditMode]);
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
