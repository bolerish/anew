import { deriveLocations, deriveVisibleFolders } from "../lib/tree";
import type { BookmarkFolder, BookmarkLocation } from "./types";
import { useLocation } from "./useLocation";
import { useTree } from "./useTree";

export type FoldersState = {
  folders: BookmarkFolder[];
  loadBookmarks: () => Promise<void>;
  locations: BookmarkLocation[];
  selectedLocationId: string | null;
  setSelectedLocation: (locationId: string) => void;
};

export function useFolders(): FoldersState {
  const { bookmarkTree, loadBookmarks } = useTree();
  const locations = deriveLocations(bookmarkTree);
  const { selectedLocationId, setSelectedLocation } = useLocation(locations);
  const folders = deriveVisibleFolders(bookmarkTree, selectedLocationId);

  return {
    folders,
    loadBookmarks,
    locations,
    selectedLocationId,
    setSelectedLocation,
  };
}
