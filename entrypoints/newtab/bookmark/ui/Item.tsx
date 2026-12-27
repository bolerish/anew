import { colorVars, spacingVars, sizeVars, radiusVars, motionVars, typo } from "@bolerish/tokens/semantic.stylex";
import { Item as BookmarkRow, ItemContent, ItemActions } from "@bolerish/ui/item";
import { Tooltip, TooltipProvider, TooltipTrigger, TooltipContent } from "@bolerish/ui/tooltip";
import * as stylex from "@stylexjs/stylex";
import { memo, type MouseEvent } from "react";
import { stopInteraction } from "~shared/lib/event";
import { useLanguage } from "~shared/lib/preferences";

import { deriveBookmarkItemView, deriveItemLabel, type BookmarkItemEntry } from "../lib/item-view";
import { useBookmarkContext, useIsActiveItem, useIsEditing } from "../model/Provider";
import { useFolderDisplay } from "../model/useFolderDisplay";
import { useItemActions } from "../model/useItemActions";
import { useItemDnd } from "../model/useItemDnd";
import { DragHandle } from "./DragHandle";
import { DropIndicator } from "./DropIndicator";
import { ItemEditor } from "./ItemEditor";
import { ItemIcon } from "./ItemIcon";
import { ItemMenu } from "./ItemMenu";
import { rowStyles } from "./row-styles";
import { tileSizes } from "./tile-sizes.stylex";
import { tileStyles } from "./tile-styles";
import { TilePopover } from "./TilePopover";

const styles = stylex.create({
  // The handle sits before the content of the tile and the menu after it, in the room the tile keeps at both sides.
  tile: {
    marginBlock: 0,
    marginInlineStart: 0,
    marginInlineEnd: 0,
    flexShrink: 0,
    paddingInline: tileSizes.action,
    width: tileSizes.width,
  },
  floatingActions: {
    flexDirection: "column",
    gap: 0,
    position: "absolute",
    top: 0,
    margin: 0,
    transform: "none",
    insetInlineEnd: `calc(${tileSizes.action} * -1)`,
    zIndex: 1,
  },
  tileMarkerContent: { flexDirection: "row", justifyContent: "center" },
  tileTitleArea: { width: "100%" },
  labelWithUrl: { display: "flex", alignItems: "baseline", gap: spacingVars.space1 },
  titleText: { overflow: "hidden", textOverflow: "ellipsis", minWidth: 0 },
  domain: { color: colorVars.fgSecondary, overflow: "hidden", textOverflow: "ellipsis", minWidth: 0, flexShrink: 3 },
  // The lines of a name that wraps are centered on the icon above them.
  tileLink: { paddingInline: 0, paddingBlock: 0, textAlign: "center" },
  actions: {
    alignSelf: "center",
    display: "flex",
    alignItems: "center",
    justifyContent: "flex-end",
    gap: spacingVars.space1,
  },

  actionVisibility: {
    opacity: { default: "var(--bookmark-actions-opacity, 0)", ":focus-within": 1 },
    pointerEvents: { default: "var(--bookmark-actions-pointer-events, none)" as "auto", ":focus-within": "auto" },
    transitionProperty: "opacity",
    transitionDuration: motionVars.durationFast,
  },
  root: { position: "relative", marginInlineStart: 0 },
  draggingContent: {
    opacity: 0.5,
    outlineStyle: "dashed",
    outlineWidth: sizeVars.stroke,
    outlineColor: colorVars.strokeFocus,
    outlineOffset: `calc(${sizeVars.stroke} * -1)`,
  },
  created: { backgroundColor: colorVars.bgFeedbackSuccess },
  row: {
    position: "relative",
    "--bookmark-actions-pointer-events": { default: "none", ":hover": "auto", ":focus-within": "auto" },
    "--bookmark-actions-opacity": { default: 0, ":hover": 1, ":focus-within": 1 },
  },
  view: {
    paddingBlock: 0,
    alignItems: "center",
    gap: spacingVars.space2,
    minHeight: sizeVars.controlMd,
    borderRadius: radiusVars.sm,
    backgroundColor: { default: null, ":hover": colorVars.interactionHover },
  },
  active: { backgroundColor: colorVars.interactionSelected },
  titleArea: { alignSelf: "center", position: "relative", display: "grid", minWidth: 0, alignItems: "center" },
  linkArea: {
    ":focus-visible": {
      outlineStyle: "solid",
      outlineColor: colorVars.strokeFocus,
      outlineWidth: sizeVars.focusRing,
      outlineOffset: sizeVars.stroke,
    },
    color: colorVars.fgPrimary,
    textDecoration: "none",
    width: "100%",
    position: "relative",
    display: "grid",
    gridTemplateColumns: "minmax(0,1fr)",
    alignItems: "center",
    minWidth: 0,
  },
  withoutIcon: { paddingInlineStart: sizeVars.controlSm },
  link: {
    pointerEvents: "auto",
    width: "100%",
    maxWidth: "100%",
    minWidth: 0,
    color: colorVars.fgPrimary,
    fontSize: typo.fontSizeSm,
    fontWeight: typo.fontWeightRegular,
    lineHeight: typo.lineHeightNormal,
    textDecoration: "none",
    overflow: "hidden",
    textOverflow: "ellipsis",
    whiteSpace: "nowrap",
    ":focus-visible": { outlineStyle: "solid", outlineColor: colorVars.strokeFocus, outlineWidth: sizeVars.focusRing },
  },
});

type ItemProps = BookmarkItemEntry & {
  showDropBefore?: boolean;
  showDropAfter?: boolean;
  isRecentlyCreated?: boolean;
  onDropIndexChange: (index: number | null) => void;
};

/** A bookmark of a folder. It renders again only when its own bookmark, place or state changes. */
export const Item = memo(function Item({
  item,
  itemIndex,
  onDropIndexChange,
  showDropBefore,
  showDropAfter,
  isRecentlyCreated,
}: ItemProps) {
  const UI_LANGUAGE = useLanguage();
  const label = deriveItemLabel(item);
  const { isEditMode, rowStore } = useBookmarkContext();
  const { display, view: displayMode } = useFolderDisplay(item.parentId);
  const { icon: iconMode } = display;
  let domain = "";
  if (displayMode === "list" && display.showUrl) {
    try {
      domain = new URL(item.url).hostname;
    } catch {
      /* Invalid legacy URLs have no domain. */
    }
  }
  const hideTitle = displayMode === "icons" && iconMode === "original" && display.showTitle === false;
  const view = deriveBookmarkItemView(item, iconMode);
  const { icon, iconMarker, showBookmarkIcon } = view;
  const isActive = useIsActiveItem(item.id);
  const isEditing = useIsEditing("item", item.id);

  function openEditor(event: MouseEvent<HTMLElement>) {
    stopInteraction(event);
    if (isEditing) return;
    rowStore.getState().editor.openInlineItemEditor(item);
  }

  const { handleRef, isDragSource, isSelfDrop, setItemElement } = useItemDnd({
    horizontal: displayMode === "icons",
    isActive,
    isEditing,
    item,
    itemIndex,
    onDropIndexChange,
  });

  const { deleteItem, moveItem } = useItemActions({ item, itemIndex });

  return (
    <div
      id={`bookmark-${item.id}`}
      data-form-popover={displayMode === "icons" ? "" : undefined}
      {...stylex.props(styles.root, displayMode === "icons" && styles.tile)}
      ref={setItemElement}
    >
      {isSelfDrop ? <DropIndicator edge="before" placement="inside" vertical={displayMode === "icons"} /> : null}
      {showDropBefore ? <DropIndicator edge="before" placement="inside" vertical={displayMode === "icons"} /> : null}
      {showDropAfter ? <DropIndicator edge="after" placement="inside" vertical /> : null}
      <div {...stylex.props(styles.row, isDragSource && styles.draggingContent)}>
        {!isEditing ? (
          <DragHandle
            floating={displayMode === "icons"}
            kind="item"
            isDragging={isDragSource}
            isEditMode={isEditMode}
            label={UI_LANGUAGE.bookmark.move}
            onMove={moveItem}
            ref={handleRef}
          />
        ) : null}
        {!isEditing || displayMode === "icons" ? (
          <BookmarkRow
            size="xs"
            xstyle={[
              displayMode !== "icons" && rowStyles.inset,
              styles.view,
              displayMode === "icons" && tileStyles.view,
              isActive && styles.active,
              isRecentlyCreated && styles.created,
            ]}
          >
            <ItemContent xstyle={[styles.titleArea, displayMode === "icons" && styles.tileTitleArea]}>
              <TooltipProvider>
                <Tooltip>
                  <TooltipTrigger
                    render={
                      <a
                        aria-label={label}
                        title={label}
                        href={item.url}
                        onClick={isEditMode ? openEditor : undefined}
                        {...stylex.props(
                          styles.linkArea,
                          displayMode !== "icons" && (showBookmarkIcon ? rowStyles.columns : styles.withoutIcon),
                          displayMode === "icons" && tileStyles.content,
                          displayMode === "icons" && iconMarker && styles.tileMarkerContent,
                        )}
                      >
                        {showBookmarkIcon ? (
                          <ItemIcon
                            icon={icon}
                            label={label}
                            marker={iconMarker}
                            size={displayMode === "icons" ? "grid" : "default"}
                          />
                        ) : null}
                        {!hideTitle ? (
                          <span
                            {...stylex.props(
                              rowStyles.labelInset,
                              styles.link,
                              Boolean(domain) && styles.labelWithUrl,
                              displayMode === "icons" && iconMode === "original" && tileStyles.label,
                              displayMode === "icons" && !iconMarker && styles.tileLink,
                            )}
                          >
                            {domain ? (
                              <>
                                <span {...stylex.props(styles.titleText)}>{label}</span>
                                <span {...stylex.props(styles.domain)}>· {domain}</span>
                              </>
                            ) : (
                              label
                            )}
                          </span>
                        ) : (
                          // Keeps the room the name takes, so the icon stays where it is without the name.
                          <span aria-hidden="true" {...stylex.props(tileStyles.label)} />
                        )}
                      </a>
                    }
                  />
                  {hideTitle ? <TooltipContent>{label}</TooltipContent> : null}
                </Tooltip>
              </TooltipProvider>
            </ItemContent>
            <ItemActions
              xstyle={[styles.actions, styles.actionVisibility, displayMode === "icons" && styles.floatingActions]}
            >
              <ItemMenu label={label} displayMode={displayMode} onEdit={openEditor} onDelete={deleteItem} />
            </ItemActions>
          </BookmarkRow>
        ) : null}
        {isEditing && displayMode !== "icons" ? <ItemEditor view={view} /> : null}
        {displayMode === "icons" ? (
          <TilePopover open={isEditing} onClose={() => rowStore.getState().editor.cancelInlineEditor()}>
            <ItemEditor view={view} placement="popover" />
          </TilePopover>
        ) : null}
      </div>
    </div>
  );
});
