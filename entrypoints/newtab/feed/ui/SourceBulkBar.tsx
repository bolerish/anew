import { colorVars, sizeVars, spacingVars, typo } from "@bolerish/tokens/semantic.stylex";
import { Button } from "@bolerish/ui/button";
import { Checkbox } from "@bolerish/ui/checkbox";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@bolerish/ui/dropdown-menu";
import { FolderPlusIcon } from "@phosphor-icons/react";
import * as stylex from "@stylexjs/stylex";
import { useState } from "react";
import { useLanguage } from "~shared/lib/preferences";

import type { FolderEntry } from "../lib/folders";
import type { FeedGroup, FeedSource } from "../lib/sources";
import { moveFeeds, removeFeeds, showFeeds } from "../model/sourceActions";
import { AddFolderForm } from "./AddFolderForm";

const styles = stylex.create({
  row: {
    display: "flex",
    alignItems: "center",
    gap: spacingVars.space2,
    minHeight: sizeVars.controlMd,
    minWidth: 0,
    fontSize: typo.fontSizeSm,
  },
  note: { color: colorVars.fgSecondary, fontSize: typo.fontSizeSm },
  actions: { display: "flex", alignItems: "center", gap: spacingVars.space1, marginInlineStart: "auto" },
  danger: { color: colorVars.fgFeedbackError },
  // The folders to move to may be many: the menu scrolls instead of growing past the window.
  folderMenu: { maxHeight: "min(20rem, 60dvh)", overflowY: "auto" },
  inFolder: (depth: number) => ({ marginInlineStart: `${depth * 0.75}rem` }),
});

type SourceBulkBarProps = {
  feeds: readonly FeedSource[];
  folder: FeedGroup;
  /** Whether the folder is chosen as an RSS folder. If not, its RSS can be moved or deleted, but not shown or hidden. */
  isSource: boolean;
  /** Every bookmark folder a feed can be moved to, with its depth for indenting. */
  folders: readonly FolderEntry[];
  selected: ReadonlySet<string>;
  onSelectedChange: (keys: readonly string[], selected: boolean) => void;
};

/** The checklist line above a folder's RSS: select all, then switch on, switch off, move, or delete what is checked. */
export function SourceBulkBar({ feeds, folder, isSource, folders, selected, onSelectedChange }: SourceBulkBarProps) {
  const copy = useLanguage().feed;
  const [confirming, setConfirming] = useState(false);
  const [namingFolder, setNamingFolder] = useState(false);
  const chosen = feeds.filter((feed) => selected.has(feed.key));
  const allSelected = feeds.length > 0 && chosen.length === feeds.length;

  function remove() {
    setConfirming(false);
    onSelectedChange(
      chosen.map((feed) => feed.key),
      false,
    );
    removeFeeds(chosen);
  }

  /** Resolves when the browser has moved them all. */
  async function move(targetId: string) {
    const moving = chosen;
    onSelectedChange(
      moving.map((feed) => feed.key),
      false,
    );
    await moveFeeds(moving, targetId);
  }

  return (
    <>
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
                            showFeeds(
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
                            showFeeds(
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
      ) : null}
      {namingFolder ? (
        // Like "new folder with selection": the folder is made in this one, and the checked RSS go into it.
        <AddFolderForm parentId={folder.id} onClose={() => setNamingFolder(false)} onCreated={move} />
      ) : null}
    </>
  );
}
