import { spacingVars } from "@bolerish/tokens/semantic.stylex";
import * as stylex from "@stylexjs/stylex";
import { SearchBar, type useSearch } from "~newtab/search";
import { usePreferences } from "~shared/lib/preferences";

import { useBookmarkSettings } from "../../settings/bookmark/model/settings";
import type { EditSession } from "../model/edit-session";
import type { BookmarkIconDisplayMode } from "../model/types";
import type { FoldersState } from "../model/useFolders";
import { Bookmark } from "./Bookmark";
import { LocationPicker } from "./LocationPicker";

const styles = stylex.create({
  searchRow: { display: "flex", alignItems: "center", flexWrap: "wrap", gap: spacingVars.space2 },
  search: { flex: 1, minWidth: "12rem" },
  location: { maxWidth: "100%", marginInlineStart: "auto" },
});

/** The bookmarks page: the search and location row above the folders. */
export function BookmarkPage({
  bookmarks: { folders, locations, selectedLocationId, loadBookmarks, setSelectedLocation },
  search,
  session,
  bookmarkIconMode,
}: {
  bookmarks: FoldersState;
  search: ReturnType<typeof useSearch>;
  session: EditSession;
  bookmarkIconMode: BookmarkIconDisplayMode;
}) {
  const preferences = usePreferences();
  const storedSettings = useBookmarkSettings();
  const isEditMode = session.active;
  const selectedLocation = locations.find((location) => location.id === selectedLocationId);

  return (
    <>
      {preferences.searchEnabled || locations.length > 1 ? (
        <div {...stylex.props(styles.searchRow)}>
          {preferences.searchEnabled ? (
            <div {...stylex.props(styles.search)}>
              <SearchBar
                results={search.visibleFolders.flatMap((folder) => folder.items)}
                onSearch={search.search}
                onValueChange={search.setQuery}
                value={search.query}
              />
            </div>
          ) : null}
          {locations.length > 1 ? (
            <div {...stylex.props(styles.location)}>
              <LocationPicker
                locations={locations}
                selectedLocationId={selectedLocationId}
                onLocationChange={setSelectedLocation}
                size="sm"
              />
            </div>
          ) : null}
        </div>
      ) : null}
      <Bookmark
        disabled={session.busy || session.failed}
        key={String(isEditMode)}
        isEditMode={isEditMode && !session.busy && !session.failed}
        settings={session.draft?.settings ?? storedSettings}
        bookmarkIconMode={bookmarkIconMode}
        folders={folders}
        isSearchActive={false}
        rootTitle={selectedLocation?.title ?? null}
        selectedLocationId={selectedLocationId}
        visibleFolders={folders}
        onBookmarksChange={loadBookmarks}
      />
    </>
  );
}
