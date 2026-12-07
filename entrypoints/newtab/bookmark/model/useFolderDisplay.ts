import type { FolderDisplay } from "../../settings/bookmark/model/schema";
import { resolveBookmarkView } from "../lib/item-view";
import { useBookmarkContext } from "./Provider";
import type { BookmarkIconDisplayMode } from "./types";

type FolderDisplayState = {
  /** The folder's own display, or the page's icons with titles shown when it has none. */
  display: FolderDisplay;
  view: "list" | "icons";
  iconMode: BookmarkIconDisplayMode;
};

/**
 * How a folder is displayed: its own settings when it has them, the page's otherwise.
 *
 * @param folderId The folder whose bookmarks are displayed. With no folder, the page's display.
 * @returns The display, the view (a grid only with site icons), and the icons of its bookmarks.
 * @example
 * const { display, view } = useFolderDisplay(folder.id);
 */
export function useFolderDisplay(folderId: string | null): FolderDisplayState {
  const { folderDisplays, folderViews, defaultView, bookmarkIconMode } = useBookmarkContext();
  const display = (folderId && folderDisplays?.[folderId]) || { icon: bookmarkIconMode, showTitle: true };
  const view = resolveBookmarkView(display.icon, (folderId && folderViews[folderId]) || defaultView);

  return { display, view, iconMode: display.icon };
}
