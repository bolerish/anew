import { colorVars, spacingVars, sizeVars, typo } from "@bolerish/tokens/semantic.stylex";
import { Button } from "@bolerish/ui/button";
import { ScrollArea, ScrollAreaViewport, ScrollAreaContent } from "@bolerish/ui/scroll-area";
import * as stylex from "@stylexjs/stylex";
import { useLanguage } from "~shared/lib/preferences";

import { resolveColumnLayout } from "../../settings/bookmark/lib/layout";
import { type BookmarkSettings } from "../../settings/bookmark/model/schema";
import {
  BookmarkProvider,
  useBookmarkContext,
  useBookmarkInteraction,
  useIsEditMode,
  useResetOnEditModeChange,
} from "../model/Provider";
import type { BookmarkFolder, BookmarkIconDisplayMode } from "../model/types";
import { useAddForm } from "../model/useAddForm";
import { useDndMove } from "../model/useDndMove";
import { useKeyboardNavigation } from "../model/useKeyboardNavigation";
import { useRowFill } from "../model/useRowFill";
import { AddFolder } from "./AddFolder";
import { AddForm } from "./AddForm";
import { ColumnLayout } from "./ColumnLayout";
import { FolderContents } from "./FolderContents";

const styles = stylex.create({
  title: {
    color: colorVars.fgSecondary,
    fontFamily: typo.fontFamilyHeading,
    fontSize: `calc(${typo.fontSizeSm} / var(--mds-content-scale, 1) * var(--mds-heading-scale, 1))`,
    lineHeight: typo.lineHeightNormal,
    overflow: "hidden",
    textOverflow: "ellipsis",
    whiteSpace: "nowrap",
  },
  root: { minHeight: 0, flexGrow: 1, overflow: "visible" },
  body: { anchorName: "--bookmark-content", position: "relative", display: "flex", height: "100%", minHeight: 0 },
  scroll: {
    flex: 1,
    minWidth: 0,
    height: "100%",
    marginInlineStart: `calc(${spacingVars.space4} - ${sizeVars.controlSm})`,
  },
  content: {
    minWidth: 0,
    display: "grid",
    gridTemplateColumns: "minmax(0, 1fr)",
    alignContent: "start",
    paddingBlock: spacingVars.space6,
    paddingInlineStart: sizeVars.controlSm,
    paddingInlineEnd: spacingVars.space4,
  },
  section: { marginInline: spacingVars.space4, display: "grid" },
  header: {
    display: "grid",
    alignItems: "center",
    minHeight: sizeVars.controlSm,
    padding: spacingVars.space1,
    borderBottomWidth: sizeVars.stroke,
    borderBottomStyle: "solid",
    borderBottomColor: colorVars.strokeDefault,
  },
});

type BookmarkProps = {
  disabled?: boolean;
  bookmarkIconMode: BookmarkIconDisplayMode;
  settings: BookmarkSettings;
  folders: BookmarkFolder[];
  isEditMode: boolean;
  onBookmarksChange: () => Promise<void>;
  rootTitle: string | null;
  selectedLocationId: string | null;
  visibleFolders: BookmarkFolder[];
};

type ContentProps = Pick<BookmarkProps, "folders" | "rootTitle" | "selectedLocationId" | "settings" | "visibleFolders">;

type RootFolderProps = {
  parentId: string;
  title: string | null;
};

export function Bookmark({
  disabled,
  bookmarkIconMode,
  settings,
  folders,
  isEditMode,
  onBookmarksChange,
  rootTitle,
  selectedLocationId,
  visibleFolders,
}: BookmarkProps) {
  return (
    <div inert={disabled} data-bookmark-editing={isEditMode} {...stylex.props(styles.root)}>
      <BookmarkProvider
        bookmarkIconMode={bookmarkIconMode}
        folderDisplays={settings.folderDisplays}
        folderViews={settings.folderViews}
        defaultView={settings.defaultView}
        folders={folders}
        isEditMode={isEditMode}
        onBookmarksChange={onBookmarksChange}
      >
        <Content
          folders={folders}
          visibleFolders={visibleFolders}
          settings={settings}
          rootTitle={rootTitle}
          selectedLocationId={selectedLocationId}
        />
      </BookmarkProvider>
    </div>
  );
}

function Content({ folders, rootTitle, selectedLocationId, settings, visibleFolders }: ContentProps) {
  const { onBookmarksChange } = useBookmarkContext();
  const isFilled = useRowFill();
  useDndMove({ folders, onBookmarksChange });

  const orderedIds = resolveColumnLayout(
    visibleFolders.map((folder) => folder.id),
    settings.layouts[selectedLocationId ?? ""],
    settings.initialColumns,
  ).columns.flat();
  const orderedFolders = orderedIds.map((id) => visibleFolders.find((folder) => folder.id === id)!);

  return (
    <div {...stylex.props(styles.body)}>
      <KeyboardNavigation folders={orderedFolders} />
      {visibleFolders.length > 1 ? <FolderContents folders={orderedFolders} /> : null}
      <ScrollArea xstyle={styles.scroll} scrollbars="both">
        <ScrollAreaViewport id="bookmark-content" tabIndex={-1} data-bookmark-scroll="">
          <ScrollAreaContent xstyle={styles.content}>
            {selectedLocationId && visibleFolders.length ? (
              <ColumnLayout
                key={selectedLocationId}
                folders={visibleFolders}
                sourceId={selectedLocationId}
                saved={settings.layouts[selectedLocationId]}
                initialColumns={settings.initialColumns}
                isFilled={isFilled}
              />
            ) : null}

            {visibleFolders.length === 0 && selectedLocationId ? (
              <RootFolder parentId={selectedLocationId} title={rootTitle} />
            ) : null}
          </ScrollAreaContent>
        </ScrollAreaViewport>
      </ScrollArea>
    </div>
  );
}

/** The keys of the list. It is a component of its own so that the folders do not render again with each key or letter. */
function KeyboardNavigation({ folders }: { folders: readonly BookmarkFolder[] }) {
  const isEditMode = useIsEditMode();
  const interaction = useBookmarkInteraction();
  useKeyboardNavigation({ ...interaction, isEditMode, visibleFolders: folders });
  useResetOnEditModeChange(() => {
    interaction.setActiveBookmark(null);
    interaction.editor.dropInlineEditor();
    // Enter saves the edits, so the focus must not stay on a link or button here, which would take the key.
    const { activeElement } = document;
    if (activeElement instanceof HTMLElement && activeElement.closest("[data-bookmark-editing]")) activeElement.blur();
  });

  return null;
}

function RootFolder({ parentId, title }: RootFolderProps) {
  const { onBookmarksChange } = useBookmarkContext();
  const form = useAddForm({ parentId, onCreated: onBookmarksChange });
  useResetOnEditModeChange(form.closeForm);
  const UI_LANGUAGE = useLanguage();
  return (
    <section {...stylex.props(styles.section)}>
      <header {...stylex.props(styles.header)}>
        <h2 {...stylex.props(styles.title)}>{title ?? UI_LANGUAGE.bookmark.rootTitle}</h2>
      </header>
      {!form.isAddingBookmark ? (
        <Button variant="ghost" align="start" onClick={form.toggleForm}>
          {UI_LANGUAGE.bookmark.addBookmark}
        </Button>
      ) : null}
      <AddForm form={form} />
      <AddFolder parentId={parentId} />
    </section>
  );
}
