import { colorVars, spacingVars, sizeVars, motionVars, layerVars } from "@bolerish/tokens/semantic.stylex";
import { Toaster } from "@bolerish/ui/toast";
import * as stylex from "@stylexjs/stylex";
import { useState } from "react";
import { DateTime } from "~newtab/date";
import { useSearch } from "~newtab/search";
import { useMotionSync } from "~shared/lib/motion";
import { useLanguage, useLanguageSync, usePreferences } from "~shared/lib/preferences";
import { useThemeSync } from "~shared/lib/theme";

import { BookmarkPage, useFolders } from "~/entrypoints/newtab/bookmark";
import { useStorageValue } from "~/entrypoints/shared/hooks/useStorageValue";

import { useEditMode } from "./bookmark/model/useEditMode";
import { EditFrame, EditToolbar } from "./bookmark/ui/EditToolbar";
import { FeedPage, ViewNav, getInitialView, sanitizeView, useViewHistory, useViewShortcuts, viewStorage } from "./feed";
import { contentLayout } from "./layout.stylex";
import { useAppearanceSync } from "./settings/appearance";
import { useSettingsShortcut } from "./settings/model/useSettingsShortcut";
import { Setting } from "./settings/ui/Setting";
import { ShortcutHints } from "./ui/ShortcutHints";
import { Wallpaper } from "./wallpaper";
import { Weather } from "./weather/ui/Weather";

const styles = stylex.create({
  skip: {
    position: "fixed",
    top: 0,
    left: 0,
    zIndex: layerVars.popup,
    padding: spacingVars.space3,
    backgroundColor: colorVars.bgSurface,
    color: colorVars.fgPrimary,
    transform: { default: "translateY(-100%)", ":focus": "translateY(0)" },
  },
  layout: {
    paddingRight: 0,
    transitionProperty: "padding-right",
    transitionDuration: motionVars.durationSlow,
    transitionTimingFunction: motionVars.easingEnter,
    ':is([data-motion-reduced="true"] *)': { transitionDuration: motionVars.durationInstant },
  },
  drawerOpen: { paddingRight: { default: 0, "@media (min-width: 900px)": `min(75vw, ${sizeVars.contentSm})` } },
  root: {
    containerType: "inline-size",
    containerName: "newtab-content",
    marginInline: "auto",
    width: "100%",
    maxWidth: "72rem",
    height: "100dvh",
    display: "flex",
    flexDirection: "column",
    paddingBlock: spacingVars.space6,
  },
  headerInfo: {
    display: "flex",
    alignItems: "center",
    flexWrap: "wrap",
    gap: spacingVars.space3,
    // As tall as the tabs beside it, so the two sit on one centerline, or form two even lines when wrapped.
    minHeight: sizeVars.controlMd,
    // Digits of one width, so the tabs after the clock do not shift when the minute changes.
    fontVariantNumeric: "tabular-nums",
  },
  // One line: the date and weather where they have always been, and at the other end one link to the other page,
  // Bookmarks or RSS. When the page is too narrow for both, the link wraps below.
  header: {
    display: "flex",
    flexWrap: "wrap",
    alignItems: "center",
    justifyContent: "space-between",
    columnGap: spacingVars.space4,
    marginBottom: spacingVars.space6,
    minHeight: sizeVars.controlMd,
    paddingInlineStart: spacingVars.space4,
  },
  hiddenTitle: {
    position: "absolute",
    width: 1,
    height: 1,
    overflow: "hidden",
    clipPath: "inset(50%)",
    whiteSpace: "nowrap",
  },
  footer: { padding: spacingVars.space4, flexShrink: 0 },

  footerRow: {
    position: "relative",
    display: "grid",
    alignItems: "center",
    justifyItems: "end",
    minHeight: sizeVars.controlLg,
  },
  footerControls: {
    display: "flex",
    width: "100%",
    justifyContent: "flex-end",
    alignItems: "center",
    gap: spacingVars.space4,
  },
});

export default function App() {
  useThemeSync();
  useMotionSync();
  useLanguageSync();
  const UI_LANGUAGE = useLanguage();
  const preferences = usePreferences();
  const bookmarks = useFolders();
  const search = useSearch(bookmarks.folders);
  const appearanceSettings = useAppearanceSync();

  // With the reader switched off in the settings, the bookmarks are all there is.
  const storedView = sanitizeView(useStorageValue(viewStorage, getInitialView));
  const view = preferences.rssEnabled ? storedView : "bookmarks";
  const isBookmarkView = view === "bookmarks";
  const changeView = useViewHistory(view);

  const [open, setOpen] = useState(false);
  const { session, hasDraft, editMessage, finishEditing, discardEditing } = useEditMode({
    settingsOpen: open,
    enabled: isBookmarkView,
    loadBookmarks: bookmarks.loadBookmarks,
  });
  useSettingsShortcut(open, setOpen);
  const isEditMode = session.active;
  useViewShortcuts(changeView, !isEditMode && preferences.rssEnabled);

  return (
    <div {...stylex.props(styles.layout, open && styles.drawerOpen)}>
      <Wallpaper />
      <EditFrame active={isEditMode} />
      {isBookmarkView ? (
        <a href="#bookmark-content" {...stylex.props(styles.skip)}>
          {UI_LANGUAGE.bookmark.skipToBookmarks}
        </a>
      ) : null}
      <main {...stylex.props(styles.root, contentLayout.page, contentLayout.width(preferences.width))}>
        <Toaster
          position="top-right"
          closeLabel={UI_LANGUAGE.feedback.close}
          clearAllProps={{ children: UI_LANGUAGE.feedback.clearAll }}
        />
        <header {...stylex.props(styles.header)}>
          <h1 {...stylex.props(styles.hiddenTitle)}>
            {isBookmarkView ? UI_LANGUAGE.settings.bookmarks : UI_LANGUAGE.feed.feeds}
          </h1>
          <div {...stylex.props(styles.headerInfo)}>
            <DateTime />
            <Weather />
          </div>
          {preferences.rssEnabled ? <ViewNav value={view} disabled={isEditMode} onChange={changeView} /> : null}
        </header>
        {isBookmarkView ? (
          <BookmarkPage
            bookmarks={bookmarks}
            search={search}
            session={session}
            bookmarkIconMode={appearanceSettings.bookmarkIconDisplayMode}
          />
        ) : (
          <FeedPage />
        )}
        <footer {...stylex.props(styles.footer)}>
          <div {...stylex.props(styles.footerRow)}>
            <EditToolbar
              session={session}
              hasDraft={hasDraft}
              editMessage={editMessage}
              finishEditing={finishEditing}
              discardEditing={discardEditing}
            />
            <div {...stylex.props(styles.footerControls)}>
              <ShortcutHints isBookmarkView={isBookmarkView} />
              <Setting open={open} onOpenChange={setOpen} />
            </div>
          </div>
        </footer>
      </main>
    </div>
  );
}
