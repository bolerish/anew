import { dropTargetForElements } from "@atlaskit/pragmatic-drag-and-drop/element/adapter";
import { colorVars, spacingVars, sizeVars, typo } from "@bolerish/tokens/semantic.stylex";
import { Accordion, AccordionContent, AccordionItem } from "@bolerish/ui/accordion";
import { Button } from "@bolerish/ui/button";
import { Item as BookmarkRow } from "@bolerish/ui/item";
import { Popover, PopoverContent, PopoverTrigger } from "@bolerish/ui/popover";
import { Tooltip, TooltipProvider, TooltipTrigger, TooltipContent } from "@bolerish/ui/tooltip";
import { PlusIcon } from "@phosphor-icons/react";
import * as stylex from "@stylexjs/stylex";
import { Fragment, useEffect, useState } from "react";
import { useStorageValue } from "~shared/hooks/useStorageValue";
import { useLanguage, usePreferences } from "~shared/lib/preferences";

import { setFolderDisplay } from "../../settings/bookmark/model/settings";
import { isItemDragData } from "../lib/dnd";
import { collapsedFoldersStorage, getInitialCollapsedFolders, setFolderExpanded } from "../model/expansion";
import { useBookmarkContext, useIsEditMode, useResetOnEditModeChange } from "../model/Provider";
import type { BookmarkFolder } from "../model/types";
import { useAddForm } from "../model/useAddForm";
import { useFolderDisplay } from "../model/useFolderDisplay";
import { useFolderDnd } from "../model/useFolderDnd";
import { useFolderResize } from "../model/useFolderResize";
import { AddFolder } from "./AddFolder";
import { AddForm } from "./AddForm";
import { DropIndicator } from "./DropIndicator";
import { FolderHeader } from "./FolderHeader";
import { Item } from "./Item";
import { resizeStyles } from "./resize-styles";
import { rowStyles } from "./row-styles";
import { Subfolders } from "./Subfolders";
import { tileSizes } from "./tile-sizes.stylex";
import { tileStyles } from "./tile-styles";
import { tilePopoverStyles } from "./TilePopover";

const styles = stylex.create({
  addLabel: {
    width: "100%",
    color: colorVars.fgSecondary,
    fontSize: typo.fontSizeSm,
  },
  addText: { minWidth: 0, overflow: "hidden", textOverflow: "ellipsis", textAlign: "start" },
  addIcon: {
    width: sizeVars.iconMd,
    height: sizeVars.iconMd,
  },
  fullWidth: { width: "100%" },
  root: {
    ':focus[data-contents-focus="true"]': {
      outlineStyle: "solid",
      outlineWidth: sizeVars.focusRing,
      outlineColor: colorVars.strokeFocus,
      transition: "none",
      outlineOffset: `calc(${sizeVars.focusRing} * -1)`,
    },
    outlineStyle: "solid",
    outlineWidth: sizeVars.focusRing,
    outlineColor: "transparent",
    outlineOffset: `calc(${sizeVars.focusRing} * -1)`,
    transition: "outline-color 200ms ease",
    ':is([data-motion-reduced="true"] *)': { transition: "none" },
    position: "relative",
    display: "grid",
    alignContent: "start",
    justifyItems: "stretch",
    width: "100%",
    minWidth: 0,
  },
  list: { paddingInlineStart: sizeVars.controlSm },
  iconGrid: {
    // Each tile keeps room at both sides for the handle and the menu of editing, and the grid starts so that the
    // content of the first tile, and not that room, starts under the name of the folder.
    display: "flex",
    flexWrap: "wrap",
    alignItems: "flex-start",
    columnGap: 0,
    rowGap: 0,
    "--bookmark-tile-height": "4.5rem",
    paddingInlineStart: `calc(${sizeVars.controlSm} + ${spacingVars.space2} - ${tileSizes.action})`,
  },

  draggingContent: {
    opacity: 0.5,
    outlineStyle: "dashed",
    outlineWidth: sizeVars.stroke,
    outlineColor: colorVars.strokeFocus,
    outlineOffset: `calc(${sizeVars.stroke} * -1)`,
  },
  accordion: { borderWidth: 0, borderRadius: 0, overflow: "visible" },
  item: { position: "relative", width: "100%", borderBottomWidth: 0 },
  divider: {
    borderBottomWidth: sizeVars.stroke,
    borderBottomStyle: "solid",
    borderBottomColor: colorVars.strokeDefault,
  },
  // The rows start where the name of the folder above them starts, not at the edge of the toggle before it.
  content: { paddingBottom: spacingVars.space4, paddingInlineEnd: 0, paddingInlineStart: spacingVars.space1 },
  height: (value: number) => ({ minHeight: `${value}rem` }),
  heightTransition: {
    transition: "min-height 200ms ease",
    ':is([data-motion-reduced="true"] *)': { transition: "none" },
  },
  resizeHeight: {
    position: "absolute",
    insetInline: 0,
    bottom: 0,
    display: "block",
    width: "100%",
    height: spacingVars.space2,
    zIndex: 1,
  },
  items: { position: "relative", display: "grid", alignContent: "start", alignItems: "start" },
  gridAdd: { flexShrink: 0, paddingInline: tileSizes.action, width: tileSizes.width },
  gridAddContent: {
    width: "100%",
    fontWeight: typo.fontWeightRegular,
    lineHeight: typo.lineHeightNormal,
    textAlign: "start",
  },
  gridAddIcon: {
    width: sizeVars.iconLg,
    height: sizeVars.iconLg,
  },
  add: { marginInlineStart: sizeVars.controlSm },
  placeholder: {
    position: "relative",
    marginInlineStart: 0,
    height: 0,
  },
  start: { position: "relative", marginBottom: `calc(${spacingVars.space3} * -1)`, height: spacingVars.space3 },
});

type FolderProps = {
  folder: BookmarkFolder;
  parentId: string;
  /** How many of the bookmarks to show while the page builds the rest. All of them when it is not set. */
  firstRows?: number;
  onMove: (direction: "down" | "up") => void;
};

type ItemStartDropZoneProps = {
  folderId: string;
  onDropIndexChange: (index: number | null) => void;
};

export function Folder({ folder, parentId, firstRows, onMove }: FolderProps) {
  const UI_LANGUAGE = useLanguage();
  const { folderDividers } = usePreferences();
  const { onBookmarksChange } = useBookmarkContext();
  const isEditMode = useIsEditMode();
  const { display, view } = useFolderDisplay(folder.id);
  const { drop, sort } = useFolderDnd(folder);
  const [dropIndex, setDropIndex] = useState<number | null>(null);
  const addForm = useAddForm({
    parentId: folder.id,
    onCreated: onBookmarksChange,
    keepDraftWhileClosing: view === "icons",
  });
  useResetOnEditModeChange(addForm.closeForm);
  const heightResize = useFolderResize((minHeight) => setFolderDisplay(folder.id, { ...display, minHeight }));
  useResetOnEditModeChange(heightResize.cancel);
  const collapsedFolders = useStorageValue(collapsedFoldersStorage, getInitialCollapsedFolders);
  const isExpanded = addForm.isAddingBookmark || collapsedFolders?.[folder.id] !== true;
  const expanded = isExpanded ? [folder.id] : [];
  const activeDropIndex = drop.isDropTarget ? folder.items.length : dropIndex;

  return (
    <>
      <section
        id={`folder-${folder.id}`}
        tabIndex={-1}
        onPointerDown={(e) => {
          delete e.currentTarget.dataset.contentsFocus;
        }}
        onBlur={(e) => {
          delete e.currentTarget.dataset.contentsFocus;
        }}
        {...stylex.props(styles.root)}
        ref={sort.ref}
      >
        {sort.dropEdge ? <DropIndicator edge={sort.dropEdge} placement="outside" offset={sort.dropOffset} /> : null}
        {sort.isSelfDrop ? <DropIndicator edge="before" placement="inside" /> : null}
        <Accordion
          xstyle={[styles.accordion, sort.isDragSource && styles.draggingContent]}
          value={expanded}
          onValueChange={(value) => void setFolderExpanded(folder.id, value.includes(folder.id))}
        >
          <AccordionItem xstyle={[styles.item, folderDividers && styles.divider]} value={folder.id}>
            <FolderHeader folder={folder} handleRef={sort.handleRef} isDragging={sort.isDragSource} onMove={onMove} />
            <AccordionContent xstyle={styles.content}>
              <div
                {...stylex.props(
                  styles.items,
                  !heightResize.isResizing && styles.heightTransition,
                  styles.height(heightResize.height ?? display.minHeight ?? 0),
                )}
                ref={drop.ref}
              >
                <Subfolders subfolders={folder.subfolders} xstyle={view === "list" ? styles.list : undefined} />
                <div {...stylex.props(styles.items, view === "icons" ? styles.iconGrid : styles.list)}>
                  {view === "list" ? <ItemStartDropZone folderId={folder.id} onDropIndexChange={setDropIndex} /> : null}
                  {folder.items.slice(0, firstRows).map((item, itemIndex) => (
                    <Fragment key={item.id}>
                      {view === "list" ? <ItemDropPlaceholder isActive={activeDropIndex === itemIndex} /> : null}
                      <Item
                        item={item}
                        itemIndex={itemIndex}
                        isRecentlyCreated={item.url === addForm.recentlyCreatedUrl}
                        onDropIndexChange={setDropIndex}
                        showDropBefore={view === "icons" && activeDropIndex === itemIndex}
                        showDropAfter={
                          view === "icons" &&
                          itemIndex === folder.items.length - 1 &&
                          activeDropIndex === folder.items.length
                        }
                      />
                    </Fragment>
                  ))}
                  {view === "list" ? <ItemDropPlaceholder isActive={activeDropIndex === folder.items.length} /> : null}
                  {view === "icons" ? (
                    <div {...stylex.props(styles.gridAdd)}>
                      <Popover
                        open={addForm.isAddingBookmark}
                        onOpenChange={(next) => (next ? addForm.toggleForm() : addForm.closeForm())}
                        onOpenChangeComplete={(open) => {
                          if (!open) addForm.resetDraft();
                        }}
                      >
                        <TooltipProvider>
                          <Tooltip>
                            <TooltipTrigger
                              render={
                                <PopoverTrigger
                                  render={
                                    <Button
                                      xstyle={styles.fullWidth}
                                      style={{
                                        height: "auto",
                                        minHeight: "var(--bookmark-tile-height)",
                                        borderWidth: 0,
                                        paddingInline: 0,
                                        paddingBlock: 0,
                                      }}
                                      size="sm"
                                      type="button"
                                      variant="ghost"
                                      aria-label={UI_LANGUAGE.bookmark.addBookmark}
                                    >
                                      <span
                                        {...stylex.props(tileStyles.content, styles.addLabel, styles.gridAddContent)}
                                      >
                                        <PlusIcon aria-hidden="true" {...stylex.props(styles.gridAddIcon)} />
                                        {/* The name would wrap and cut in a narrow tile, so the tooltip says it. The
                                            empty label keeps the room a name takes, so the plus stays level with the
                                            icons. */}
                                        <span aria-hidden="true" {...stylex.props(tileStyles.label)} />
                                      </span>
                                    </Button>
                                  }
                                />
                              }
                            />
                            <TooltipContent side="bottom">{UI_LANGUAGE.bookmark.addBookmark}</TooltipContent>
                          </Tooltip>
                        </TooltipProvider>
                        <PopoverContent initialFocus={false} finalFocus={false} xstyle={tilePopoverStyles.popup}>
                          <AddForm form={addForm} placement="popover" />
                        </PopoverContent>
                      </Popover>
                    </div>
                  ) : null}
                </div>
                {view === "list" ? (
                  <div {...stylex.props(styles.add)}>
                    {!addForm.isAddingBookmark ? (
                      <BookmarkRow size="xs" xstyle={rowStyles.inset}>
                        <Button
                          xstyle={styles.fullWidth}
                          style={{ borderWidth: 0, paddingInline: 0 }}
                          align="start"
                          size="sm"
                          type="button"
                          variant="ghost"
                          onClick={addForm.toggleForm}
                        >
                          <span {...stylex.props(rowStyles.columns, styles.addLabel)}>
                            <span aria-hidden="true" {...stylex.props(rowStyles.iconSlot)}>
                              <PlusIcon aria-hidden="true" {...stylex.props(styles.addIcon)} />
                            </span>
                            <span {...stylex.props(rowStyles.labelInset, styles.addText)}>
                              {UI_LANGUAGE.bookmark.addBookmark}
                            </span>
                          </span>
                        </Button>
                      </BookmarkRow>
                    ) : null}
                    <AddForm form={addForm} />
                  </div>
                ) : null}
              </div>
            </AccordionContent>
            {expanded.includes(folder.id) ? (
              <button
                type="button"
                data-bookmark-resize=""
                aria-label={UI_LANGUAGE.settings.resizeFolderHeight}
                {...stylex.props(
                  resizeStyles.handle,
                  resizeStyles.horizontal,
                  isEditMode && [resizeStyles.editing, resizeStyles.horizontalGrip],
                  styles.resizeHeight,
                )}
                onPointerDown={heightResize.handleStart}
                onPointerMove={heightResize.handleMove}
                onPointerUp={heightResize.handleEnd}
                onPointerCancel={heightResize.cancel}
                onDoubleClick={heightResize.reset}
                onKeyDown={heightResize.handleKeyDown}
              />
            ) : null}
          </AccordionItem>
        </Accordion>
      </section>
      <AddFolder index={(folder.bookmarkIndex ?? 0) + 1} parentId={parentId} />
    </>
  );
}

function ItemDropPlaceholder({ isActive }: { isActive: boolean }) {
  return (
    <div aria-hidden="true" {...stylex.props(styles.placeholder)}>
      {isActive ? <DropIndicator edge="before" placement="inside" /> : null}
    </div>
  );
}

function ItemStartDropZone({ folderId, onDropIndexChange }: ItemStartDropZoneProps) {
  const [element, setElement] = useState<HTMLDivElement | null>(null);

  useEffect(() => {
    if (!element) return;

    return dropTargetForElements({
      element,
      canDrop: ({ source }) => isItemDragData(source.data),
      getData: () => ({ kind: "item-start", parentId: folderId }),
      onDragEnter: () => onDropIndexChange(0),
      onDragLeave: () => onDropIndexChange(null),
      onDrop: () => onDropIndexChange(null),
    });
  }, [element, folderId, onDropIndexChange]);

  return <div aria-hidden="true" {...stylex.props(styles.start)} ref={setElement} />;
}
