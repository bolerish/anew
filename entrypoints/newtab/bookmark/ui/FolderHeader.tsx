import { colorVars, spacingVars, sizeVars, radiusVars, motionVars, typo } from "@bolerish/tokens/semantic.stylex";
import { AccordionTrigger } from "@bolerish/ui/accordion";
import * as stylex from "@stylexjs/stylex";
import { useRef, type Ref, type MouseEvent } from "react";
import { stopInteraction } from "~shared/lib/event";
import { useLanguage } from "~shared/lib/preferences";
import { inputFocusStyles } from "~shared/styles/input-focus";

import { useBookmarkContext } from "../model/Provider";
import { isRootBookmarkFolder, type BookmarkFolder } from "../model/types";
import { DragHandle } from "./DragHandle";
import { editorStyles } from "./editor-styles";
import { FolderMenu } from "./FolderMenu";
import { FolderTitleEditor } from "./FolderTitleEditor";
import { rowStyles } from "./row-styles";

const styles = stylex.create({
  actions: {
    alignSelf: "center",
    display: "flex",
    alignItems: "center",
    justifyContent: "flex-end",
    gap: spacingVars.space1,
  },
  titleRow: {
    display: "flex",
    minWidth: 0,
    alignItems: "center",
    gap: spacingVars.space2,
    color: colorVars.fgSecondary,
    fontFamily: typo.fontFamilyHeading,
    fontSize: `calc(${typo.fontSizeSm} / var(--mds-content-scale, 1) * var(--mds-heading-scale, 1))`,
    fontWeight: typo.fontWeightRegular,
    lineHeight: typo.lineHeightNormal,
  },
  titleButton: {
    appearance: "none",
    padding: 0,
    borderWidth: 0,
    borderStyle: "none",
    outline: "none",
    ":focus-visible": {
      outlineWidth: sizeVars.focusRing,
      outlineStyle: "solid",
      outlineColor: colorVars.strokeFocus,
      outlineOffset: sizeVars.stroke,
    },
    backgroundColor: "transparent",
    textAlign: "start",
    cursor: "pointer",
    flexGrow: 1,
    minWidth: 0,
  },

  title: {
    paddingInline: spacingVars.space1,
    fontWeight: "inherit",
    color: colorVars.fgSecondary,
    fontFamily: typo.fontFamilyHeading,
    fontSize: `calc(${typo.fontSizeSm} / var(--mds-content-scale, 1) * var(--mds-heading-scale, 1))`,
    lineHeight: typo.lineHeightNormal,
    overflow: "hidden",
    textOverflow: "ellipsis",
    whiteSpace: "nowrap",
  },
  actionVisibility: {
    opacity: { default: "var(--bookmark-actions-opacity, 0)", ":focus-within": 1 },
    pointerEvents: { default: "var(--bookmark-actions-pointer-events, none)" as "auto", ":focus-within": "auto" },
    transitionProperty: "opacity",
    transitionDuration: motionVars.durationFast,
  },
  header: {
    position: "relative",
    marginInline: 0,
    display: "grid",
    gridTemplateColumns: "minmax(0,1fr) auto",
    alignItems: "center",
    gap: spacingVars.space2,
    borderBottomWidth: 0,
    borderRadius: radiusVars.sm,
    "--bookmark-actions-pointer-events": { default: "none", ":hover": "auto", ":focus-within": "auto" },
    "--bookmark-actions-opacity": { default: 0, ":hover": 1, ":focus-within": 1 },
    ":hover": { backgroundColor: colorVars.interactionHover },
  },
});

type FolderHeaderProps = {
  folder: BookmarkFolder;
  handleRef: Ref<HTMLButtonElement>;
  isDragging: boolean;
  onMove: (direction: "down" | "up") => void;
};

export function FolderHeader({ folder, handleRef, isDragging, onMove }: FolderHeaderProps) {
  const UI_LANGUAGE = useLanguage();
  const toggleRef = useRef<HTMLButtonElement | null>(null);
  const { editor, isEditMode } = useBookmarkContext();
  const canModify = !isRootBookmarkFolder(folder);
  const isEditing = editor.inlineEditingBookmark?.kind === "folder" && editor.inlineEditingBookmark.id === folder.id;

  function openEditor(event: MouseEvent<HTMLElement>) {
    stopInteraction(event);
    editor.openInlineFolderEditor(folder);
  }

  const folderToggle = (
    <AccordionTrigger
      data-folder-trigger=""
      aria-label={`${folder.displayTitle} ${UI_LANGUAGE.bookmark.toggleFolder}`}
      ref={toggleRef}
      style={{ minHeight: sizeVars.controlMd, paddingBlock: 0 }}
      xstyle={rowStyles.folderToggle}
      type="button"
    />
  );

  return (
    <header
      {...stylex.props(
        styles.header,
        rowStyles.folderInset,
        isEditing && [editorStyles.group, inputFocusStyles.underline],
      )}
    >
      {!isEditing ? (
        <DragHandle
          kind="folder"
          isDragging={isDragging}
          isEditMode={isEditMode}
          label={UI_LANGUAGE.bookmark.moveFolder}
          onMove={onMove}
          ref={handleRef}
        />
      ) : null}
      {isEditing && canModify ? (
        <FolderTitleEditor toggle={folderToggle} />
      ) : (
        <>
          <div {...stylex.props(styles.titleRow)}>
            {folderToggle}
            <button
              data-folder-trigger=""
              type="button"
              {...stylex.props(styles.titleButton)}
              onClick={(e) => {
                if (isEditMode && canModify) openEditor(e);
                else toggleRef.current?.click();
              }}
            >
              <span {...stylex.props(styles.title)}>{folder.displayTitle}</span>
            </button>
          </div>
          <div {...stylex.props(styles.actions, styles.actionVisibility)}>
            <FolderMenu folder={folder} onEdit={openEditor} />
          </div>
        </>
      )}
    </header>
  );
}
