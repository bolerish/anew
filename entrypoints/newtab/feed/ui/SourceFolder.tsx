import { colorVars, radiusVars, sizeVars, spacingVars, typo } from "@bolerish/tokens/semantic.stylex";
import { Badge } from "@bolerish/ui/badge";
import { Button } from "@bolerish/ui/button";
import { Checkbox } from "@bolerish/ui/checkbox";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@bolerish/ui/dropdown-menu";
import { ScrollArea, ScrollAreaContent, ScrollAreaViewport } from "@bolerish/ui/scroll-area";
import { Switch } from "@bolerish/ui/switch";
import { FolderPlusIcon, FolderSimpleIcon, PlusIcon } from "@phosphor-icons/react";
import * as stylex from "@stylexjs/stylex";
import { useState } from "react";
import { moveItem } from "~newtab/bookmark/api/move";
import { deleteItem } from "~newtab/bookmark/api/update";
import { notifyError } from "~shared/lib/notify-error";
import { useLanguage } from "~shared/lib/preferences";

import type { FeedGroup, FeedSource } from "../lib/sources";
import { changeFeedCache, changeSources, setFeedsDisabled } from "../model/store";
import type { FeedCache } from "../model/types";
import { AddFeedForm } from "./AddFeedForm";
import { AddFolderForm } from "./AddFolderForm";
import { errorMessage } from "./messages";

const styles = stylex.create({
  // The tools stay in place and only the list scrolls, so the dialog keeps its size however many RSS a folder has.
  root: { display: "flex", flexDirection: "column", gap: spacingVars.space1, flex: 1, minHeight: 0 },
  // The list scrolls inside its area, which would cut the focus ring of the rows at its edges. The list keeps a
  // little room around it for the ring, and the area takes that room back so nothing moves.
  scroll: { flex: 1, minHeight: 0, margin: `calc(${spacingVars.space1} * -1)` },
  list: {
    display: "grid",
    gap: spacingVars.space1,
    padding: spacingVars.space1,
    paddingInlineEnd: `calc(${spacingVars.space2} + ${spacingVars.space1})`,
  },
  row: {
    display: "flex",
    alignItems: "center",
    gap: spacingVars.space2,
    minHeight: sizeVars.controlMd,
    minWidth: 0,
    fontSize: typo.fontSizeSm,
  },
  grow: { flex: 1, minWidth: 0, display: "flex", alignItems: "baseline", gap: spacingVars.space1 },
  ellipsis: { overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap", minWidth: 0 },
  muted: { color: colorVars.fgSecondary, flexShrink: 3 },
  off: { color: colorVars.fgTertiary },
  note: { color: colorVars.fgSecondary, fontSize: typo.fontSizeSm },
  actions: { display: "flex", alignItems: "center", gap: spacingVars.space1, marginInlineStart: "auto" },
  danger: { color: colorVars.fgFeedbackError },
  icon: { width: sizeVars.iconMd, height: sizeVars.iconMd },
  // A folder row: its icon takes the place of the checkbox, so the names line up with the RSS below.
  folderRow: {
    appearance: "none",
    display: "flex",
    alignItems: "center",
    gap: spacingVars.space2,
    width: "100%",
    minHeight: sizeVars.controlMd,
    minWidth: 0,
    padding: 0,
    borderWidth: 0,
    borderRadius: radiusVars.sm,
    backgroundColor: { default: "transparent", ":hover": colorVars.interactionHover },
    color: "inherit",
    font: "inherit",
    fontSize: typo.fontSizeSm,
    textAlign: "start",
    cursor: "pointer",
    ":focus-visible": {
      outlineStyle: "solid",
      outlineWidth: sizeVars.focusRing,
      outlineColor: colorVars.strokeFocus,
    },
  },
  folderIcon: {
    display: "flex",
    alignItems: "center",
    justifyContent: "center",
    width: sizeVars.iconLg,
    flexShrink: 0,
    color: colorVars.fgSecondary,
  },
  // The plus lines up with the checkboxes above it: the button's own padding is taken back.
  addButton: { marginInlineStart: `calc(${spacingVars.space3} * -1)` },
  // The folders to move to may be many: the menu scrolls instead of growing past the window.
  folderMenu: { maxHeight: "min(20rem, 60dvh)", overflowY: "auto" },
  inFolder: (depth: number) => ({ marginInlineStart: `${depth * 0.75}rem` }),
});

type SourceFolderProps = {
  cache: FeedCache;
  feeds: readonly FeedSource[];
  folder: FeedGroup;
  /** Whether the folder is chosen as an RSS folder. If not, its bookmarks can still be managed, but not shown or hidden. */
  isSource: boolean;
  /** Every bookmark folder a feed can be moved to, with its depth for indenting. */
  folders: readonly { id: string; title: string; depth: number }[];
  /** The folders inside this one, listed above its RSS. */
  subfolders: readonly { id: string; title: string; count: number }[];
  onOpenFolder: (folderId: string) => void;
  selected: ReadonlySet<string>;
  onSelectedChange: (keys: readonly string[], selected: boolean) => void;
};

/** What an opened folder holds: its RSS with on/off switches, a checklist for bulk changes, and an add row. */
export function SourceFolder({
  cache,
  feeds,
  folder,
  folders,
  subfolders,
  onOpenFolder,
  isSource,
  selected,
  onSelectedChange,
}: SourceFolderProps) {
  const { feed: copy, bookmark: bookmarkCopy } = useLanguage();
  const [adding, setAdding] = useState(false);
  const [confirming, setConfirming] = useState(false);
  const [namingFolder, setNamingFolder] = useState(false);
  const chosen = feeds.filter((feed) => selected.has(feed.key));
  const allSelected = feeds.length > 0 && chosen.length === feeds.length;

  /** Switch feeds on or off. One that was found not to be RSS is checked again at once, not after a day. */
  function show(keys: readonly string[], shown: boolean) {
    void changeSources((current) => setFeedsDisabled(current, keys, !shown));
    if (!shown) return;
    const again = new Set(keys);
    void changeFeedCache((current) =>
      Object.fromEntries(
        Object.entries(current).filter(([key, state]) => !(again.has(key) && state.error === "parse")),
      ),
    );
  }

  function remove() {
    setConfirming(false);
    onSelectedChange(
      chosen.map((feed) => feed.key),
      false,
    );
    for (const feed of chosen) {
      void deleteItem({ id: feed.bookmarkId, parentId: feed.groupId, title: feed.title, url: feed.url }).catch(
        notifyError,
      );
    }
  }

  /** Move the checked RSS into a folder. Resolves when the browser has moved them all. */
  async function move(targetId: string) {
    const moving = chosen;
    onSelectedChange(
      moving.map((feed) => feed.key),
      false,
    );
    await Promise.all(
      moving.map((feed) =>
        moveItem(
          { id: feed.bookmarkId, parentId: feed.groupId, title: feed.title, url: feed.url },
          { parentId: targetId },
        ).catch(notifyError),
      ),
    );
  }

  return (
    <div {...stylex.props(styles.root)}>
      {isSource ? null : <span {...stylex.props(styles.note)}>{copy.previewNote}</span>}
      {feeds.length > 0 ? (
        <div {...stylex.props(styles.row)}>
          <Checkbox
            aria-label={`${copy.selectAll}: ${folder.title}`}
            checked={allSelected}
            indeterminate={chosen.length > 0 && !allSelected}
            onCheckedChange={(checked) =>
              onSelectedChange(
                feeds.map((feed) => feed.key),
                checked === true,
              )
            }
          />
          {chosen.length === 0 ? (
            <span {...stylex.props(styles.note)}>{copy.selectAll}</span>
          ) : (
            <>
              <output {...stylex.props(styles.note)}>{copy.selectedCount(chosen.length)}</output>
              <div {...stylex.props(styles.actions)}>
                {confirming ? (
                  <>
                    <span {...stylex.props(styles.danger)}>{copy.confirmDelete(chosen.length)}</span>
                    <Button size="sm" variant="destructive" onClick={remove}>
                      {copy.deleteFeed}
                    </Button>
                    <Button size="sm" variant="ghost" onClick={() => setConfirming(false)}>
                      {copy.cancel}
                    </Button>
                  </>
                ) : (
                  <>
                    {isSource ? (
                      <>
                        <Button
                          size="sm"
                          variant="ghost"
                          onClick={() =>
                            show(
                              chosen.map((feed) => feed.key),
                              true,
                            )
                          }
                        >
                          {copy.activate}
                        </Button>
                        <Button
                          size="sm"
                          variant="ghost"
                          onClick={() =>
                            show(
                              chosen.map((feed) => feed.key),
                              false,
                            )
                          }
                        >
                          {copy.deactivate}
                        </Button>
                      </>
                    ) : null}
                    <DropdownMenu>
                      <DropdownMenuTrigger
                        render={
                          <Button size="sm" variant="ghost">
                            {copy.moveToFolder}
                          </Button>
                        }
                      />
                      <DropdownMenuContent align="end" xstyle={styles.folderMenu}>
                        <DropdownMenuItem onClick={() => setNamingFolder(true)}>
                          <FolderPlusIcon aria-hidden="true" />
                          {copy.moveToNewFolder}
                        </DropdownMenuItem>
                        <DropdownMenuSeparator />
                        {folders
                          .filter((target) => target.id !== folder.id)
                          .map((target) => (
                            <DropdownMenuItem key={target.id} onClick={() => void move(target.id)}>
                              <span {...stylex.props(styles.inFolder(target.depth - 1))}>{target.title}</span>
                            </DropdownMenuItem>
                          ))}
                      </DropdownMenuContent>
                    </DropdownMenu>
                    <Button size="sm" variant="ghost" onClick={() => setConfirming(true)}>
                      <span {...stylex.props(styles.danger)}>{copy.deleteFeed}</span>
                    </Button>
                  </>
                )}
              </div>
            </>
          )}
        </div>
      ) : subfolders.length === 0 ? (
        <span {...stylex.props(styles.note)}>{copy.noFeedsInFolders}</span>
      ) : null}
      {namingFolder ? (
        // Like "new folder with selection": the folder is made in this one, and the checked RSS go into it.
        <AddFolderForm parentId={folder.id} onClose={() => setNamingFolder(false)} onCreated={move} />
      ) : null}
      <ScrollArea xstyle={styles.scroll}>
        <ScrollAreaViewport>
          <ScrollAreaContent>
            <div {...stylex.props(styles.list)}>
              {subfolders.map((subfolder) => (
                <button
                  key={subfolder.id}
                  type="button"
                  aria-label={bookmarkCopy.openFolder(subfolder.title, subfolder.count)}
                  onClick={() => onOpenFolder(subfolder.id)}
                  {...stylex.props(styles.folderRow)}
                >
                  <span aria-hidden="true" {...stylex.props(styles.folderIcon)}>
                    <FolderSimpleIcon aria-hidden="true" {...stylex.props(styles.icon)} />
                  </span>
                  <span {...stylex.props(styles.grow)}>
                    <span {...stylex.props(styles.ellipsis)}>{subfolder.title}</span>
                  </span>
                  <span {...stylex.props(styles.muted)}>{subfolder.count}</span>
                </button>
              ))}
              {feeds.map((feed) => {
                const error = cache[feed.key]?.error ?? null;
                return (
                  <div key={feed.key} {...stylex.props(styles.row)}>
                    <Checkbox
                      aria-label={`${copy.selectRow}: ${feed.title}`}
                      checked={selected.has(feed.key)}
                      onCheckedChange={(checked) => onSelectedChange([feed.key], checked === true)}
                    />
                    <span {...stylex.props(styles.grow, feed.disabled && styles.off)}>
                      <span title={feed.title} {...stylex.props(styles.ellipsis)}>
                        {feed.title}
                      </span>
                      <span {...stylex.props(styles.ellipsis, styles.muted)}>· {hostOf(feed.url)}</span>
                    </span>
                    {isSource && error && (!feed.disabled || error === "parse") ? (
                      <Badge variant="destructive">{errorMessage(copy, error)}</Badge>
                    ) : null}
                    {isSource ? (
                      <Switch
                        aria-label={`${copy.showInFeed}: ${feed.title}`}
                        checked={!feed.disabled}
                        onCheckedChange={(shown) => show([feed.key], shown)}
                      />
                    ) : null}
                  </div>
                );
              })}
              {adding ? (
                <AddFeedForm folders={[folder]} onClose={() => setAdding(false)} />
              ) : (
                <Button
                  size="sm"
                  variant="ghost"
                  align="start"
                  xstyle={styles.addButton}
                  onClick={() => setAdding(true)}
                >
                  <PlusIcon aria-hidden="true" {...stylex.props(styles.icon)} /> {copy.addFeed}
                </Button>
              )}
            </div>
          </ScrollAreaContent>
        </ScrollAreaViewport>
      </ScrollArea>
    </div>
  );
}

function hostOf(url: string) {
  try {
    return new URL(url).host;
  } catch {
    return url;
  }
}
