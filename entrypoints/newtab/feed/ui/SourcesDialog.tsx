import { colorVars, sizeVars, spacingVars, typo } from "@bolerish/tokens/semantic.stylex";
import {
  Breadcrumb,
  BreadcrumbItem,
  BreadcrumbList,
  BreadcrumbPage,
  BreadcrumbSeparator,
} from "@bolerish/ui/breadcrumb";
import { Button } from "@bolerish/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@bolerish/ui/dialog";
import * as stylex from "@stylexjs/stylex";
import { Fragment, useState } from "react";
import { deriveLocations } from "~newtab/bookmark/lib/tree";
import type { BookmarkTreeNode } from "~newtab/bookmark/model/types";
import { useLanguage } from "~shared/lib/preferences";

import { describeViewedFolder, pickViewedFolder } from "../lib/folders";
import type { SourceSet } from "../lib/sources";
import { changeSources, setFolderChosen, type SourceSettings } from "../model/store";
import type { FeedCache } from "../model/types";
import { setViewedFolder, useViewedFolder } from "../model/viewedFolder";
import { FolderTree } from "./FolderTree";
import { useFolderLabel } from "./messages";
import { SourceFolder } from "./SourceFolder";

const styles = stylex.create({
  content: { width: "min(46rem, calc(100vw - 2rem))", maxWidth: "none" },
  panes: {
    display: "grid",
    // Side by side on a wide window; stacked when there is no room.
    gridTemplateColumns: {
      default: "minmax(0, 1fr)",
      "@media (min-width: 640px)": "minmax(10rem, 14rem) minmax(0, 1fr)",
    },
    // Stacked, the folders get three tenths of the height (three or four rows) and the RSS under them the rest.
    gridTemplateRows: { default: "minmax(0, 30%) minmax(0, 1fr)", "@media (min-width: 640px)": "minmax(0, 1fr)" },
    // A fixed height keeps the dialog from growing and shrinking as folders are viewed.
    height: "min(30rem, 70dvh)",
    minHeight: 0,
    borderTopWidth: sizeVars.stroke,
    borderTopStyle: "solid",
    borderTopColor: colorVars.strokeDefault,
  },
  folders: {
    display: "grid",
    alignContent: "start",
    minHeight: 0,
    overflowY: "auto",
    paddingBlock: spacingVars.space2,
    // Room for the focus ring of the checkboxes at the edge, taken back from the margin so nothing moves.
    paddingInlineStart: spacingVars.space1,
    marginInlineStart: `calc(${spacingVars.space1} * -1)`,
    paddingInlineEnd: spacingVars.space2,
    borderInlineEndWidth: { default: 0, "@media (min-width: 640px)": sizeVars.stroke },
    borderInlineEndStyle: "solid",
    borderInlineEndColor: colorVars.strokeDefault,
  },
  // The title stays in place; what is under it scrolls inside its own area.
  detail: {
    display: "flex",
    flexDirection: "column",
    gap: spacingVars.space2,
    minHeight: 0,
    paddingBlock: spacingVars.space2,
    paddingInlineStart: { default: 0, "@media (min-width: 640px)": spacingVars.space3 },
    // Stacked, a line above the open folder closes the folders off from it, as the line above them opens them.
    borderBlockStartWidth: { default: sizeVars.stroke, "@media (min-width: 640px)": 0 },
    borderBlockStartStyle: "solid",
    borderBlockStartColor: colorVars.strokeDefault,
  },
  // The first name lines up with the rows below it: the button's own padding is taken back.
  crumbFirst: { marginInlineStart: `calc(${spacingVars.space3} * -1)` },
  crumb: { color: colorVars.fgSecondary, fontSize: typo.fontSizeSm, fontWeight: typo.fontWeightRegular },
  title: {
    margin: 0,
    color: colorVars.fgPrimary,
    fontSize: typo.fontSizeMd,
    fontWeight: typo.fontWeightSemibold,
    overflowWrap: "anywhere",
  },
  note: { margin: 0, color: colorVars.fgSecondary, fontSize: typo.fontSizeSm },
});

type SourcesDialogProps = {
  bookmarkTree: readonly BookmarkTreeNode[];
  cache: FeedCache;
  open: boolean;
  settings: SourceSettings;
  sources: SourceSet;
  onOpenChange: (open: boolean) => void;
};

/** Folders on the left, the viewed folder's RSS on the right: pick sources, then manage what is in them. */
export function SourcesDialog({ bookmarkTree, cache, open, settings, sources, onOpenChange }: SourcesDialogProps) {
  const copy = useLanguage().feed;
  const folderLabel = useFolderLabel();
  const remembered = useViewedFolder();
  const [selected, setSelected] = useState<ReadonlySet<string>>(new Set());
  const entries = deriveLocations(bookmarkTree);
  // The browser's root folders (Bookmarks bar, ...) only head a section; the folders under them are the choices.
  const folders = entries.filter((folder) => folder.depth > 0);
  const chosen = new Set(settings.folderIds ?? []);
  const viewedId = pickViewedFolder(folders, sources.groups, remembered);
  const viewed = describeViewedFolder(bookmarkTree, entries, sources, viewedId);

  function changeSelection(keys: readonly string[], isSelected: boolean) {
    setSelected((current) => {
      const next = new Set(current);
      for (const key of keys) {
        if (isSelected) next.add(key);
        else next.delete(key);
      }
      return next;
    });
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent closeLabel={copy.close} xstyle={styles.content}>
        <DialogHeader>
          <DialogTitle>{copy.sourcesTitle}</DialogTitle>
          <DialogDescription>{copy.sourcesDescription}</DialogDescription>
        </DialogHeader>
        <div {...stylex.props(styles.panes)}>
          <nav aria-label={copy.foldersHeading} {...stylex.props(styles.folders)}>
            <FolderTree
              entries={entries}
              chosen={chosen}
              viewedId={viewedId}
              countOf={(id) =>
                sources.groups.some((group) => group.id === id)
                  ? sources.feeds.filter((feed) => feed.groupId === id).length
                  : null
              }
              onChoose={(id, isChosen) => void changeSources((current) => setFolderChosen(current, id, isChosen))}
              onView={(id) => void setViewedFolder(id)}
            />
          </nav>
          <section {...stylex.props(styles.detail)}>
            {viewed ? (
              <>
                <Breadcrumb aria-label={copy.folderPath}>
                  <BreadcrumbList>
                    {viewed.path.map((folder, index) =>
                      index < viewed.path.length - 1 ? (
                        <Fragment key={folder.id}>
                          <BreadcrumbItem>
                            <Button
                              type="button"
                              variant="ghost"
                              size="sm"
                              xstyle={index === 0 && styles.crumbFirst}
                              onClick={() => void setViewedFolder(folder.id)}
                            >
                              <span {...stylex.props(styles.crumb)}>{folder.title}</span>
                            </Button>
                          </BreadcrumbItem>
                          <BreadcrumbSeparator />
                        </Fragment>
                      ) : (
                        <BreadcrumbItem key={folder.id}>
                          <BreadcrumbPage>
                            <span title={folder.title} {...stylex.props(styles.title)}>
                              {folder.title}
                            </span>
                          </BreadcrumbPage>
                        </BreadcrumbItem>
                      ),
                    )}
                  </BreadcrumbList>
                </Breadcrumb>
                <SourceFolder
                  cache={cache}
                  feeds={viewed.feeds}
                  folder={viewed.folder}
                  folders={folders}
                  subfolders={viewed.subfolders.map((subfolder) => ({
                    ...subfolder,
                    title: folderLabel(subfolder.id, subfolder.title),
                  }))}
                  onOpenFolder={(id) => void setViewedFolder(id)}
                  isSource={viewed.isSource}
                  selected={selected}
                  onSelectedChange={changeSelection}
                />
              </>
            ) : null}
          </section>
        </div>
      </DialogContent>
    </Dialog>
  );
}
