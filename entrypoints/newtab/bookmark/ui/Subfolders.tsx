import { colorVars, motionVars, radiusVars, sizeVars, spacingVars, typo } from "@bolerish/tokens/semantic.stylex";
import { Accordion, AccordionContent, AccordionItem, AccordionTrigger } from "@bolerish/ui/accordion";
import { Button } from "@bolerish/ui/button";
import { ButtonGroup } from "@bolerish/ui/button-group";
import { Input } from "@bolerish/ui/input";
import { Item as BookmarkRow } from "@bolerish/ui/item";
import { CheckIcon, XIcon } from "@phosphor-icons/react";
import * as stylex from "@stylexjs/stylex";
import { useEffect, useRef, useState, type SubmitEvent } from "react";
import { stopInteraction } from "~shared/lib/event";
import { notifyError } from "~shared/lib/notify-error";
import { useLanguage } from "~shared/lib/preferences";
import { inputFocusStyles } from "~shared/styles/input-focus";

import { deleteFolder } from "../api/update";
import { deriveBookmarkItemView, deriveItemLabel } from "../lib/item-view";
import { useBookmarkContext } from "../model/Provider";
import type { BookmarkFolder, BookmarkItem, BookmarkSubfolder } from "../model/types";
import { editorStyles } from "./editor-styles";
import { FolderActionsMenu } from "./FolderActionsMenu";
import { ItemIcon } from "./ItemIcon";
import { rowStyles } from "./row-styles";
import { SaveError } from "./SaveError";

const styles = stylex.create({
  list: { display: "grid", listStyle: "none", margin: 0, padding: 0 },
  row: { paddingBlock: 0, minHeight: sizeVars.controlMd, borderRadius: radiusVars.sm },
  hover: { backgroundColor: { default: null, ":hover": colorVars.interactionHover } },
  link: {
    width: "100%",
    minHeight: sizeVars.controlMd,
    color: colorVars.fgPrimary,
    textDecoration: "none",
    ":focus-visible": {
      outlineStyle: "solid",
      outlineColor: colorVars.strokeFocus,
      outlineWidth: sizeVars.focusRing,
      outlineOffset: sizeVars.stroke,
    },
  },
  title: {
    fontSize: typo.fontSizeSm,
    lineHeight: typo.lineHeightNormal,
    overflow: "hidden",
    textOverflow: "ellipsis",
    whiteSpace: "nowrap",
  },
  accordion: { borderWidth: 0, borderRadius: 0, overflow: "visible" },
  item: { position: "relative", borderBottomWidth: 0 },
  // What is inside a folder lines up with the name of that folder.
  content: {
    paddingBottom: 0,
    paddingInlineEnd: 0,
    paddingInlineStart: sizeVars.controlSm,
  },
  // The same header as a folder of the page: a toggle, then the name, and the folder's menu at the end.
  folderRow: {
    position: "relative",
    display: "grid",
    gridTemplateColumns: "minmax(0, 1fr) auto",
    alignItems: "center",
    gap: spacingVars.space2,
    borderRadius: radiusVars.sm,
    color: colorVars.fgSecondary,
    "--subfolder-actions-opacity": { default: 0, ":hover": 1, ":focus-within": 1 },
    backgroundColor: { default: null, ":hover": colorVars.interactionHover },
  },
  titleRow: {
    display: "flex",
    minWidth: 0,
    alignItems: "center",
    gap: spacingVars.space2,
    fontFamily: typo.fontFamilyHeading,
    fontSize: `calc(${typo.fontSizeSm} / var(--mds-content-scale, 1) * var(--mds-heading-scale, 1))`,
    fontWeight: typo.fontWeightRegular,
    lineHeight: typo.lineHeightNormal,
  },
  actions: {
    display: "flex",
    alignItems: "center",
    opacity: "var(--subfolder-actions-opacity, 0)",
    transitionProperty: "opacity",
    transitionDuration: motionVars.durationFast,
  },
  contents: { display: "contents" },
  input: { minWidth: 0, width: "100%", flexGrow: 1 },
  icon: { width: sizeVars.iconMd, height: sizeVars.iconMd },
  toggle: { width: sizeVars.controlSm, flexShrink: 0, margin: 0 },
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
    minHeight: sizeVars.controlMd,
  },
  folderTitle: {
    paddingInline: spacingVars.space1,
    fontFamily: typo.fontFamilyHeading,
    color: colorVars.fgSecondary,
    fontSize: `calc(${typo.fontSizeSm} / var(--mds-content-scale, 1) * var(--mds-heading-scale, 1))`,
    lineHeight: typo.lineHeightNormal,
    overflow: "hidden",
    textOverflow: "ellipsis",
    whiteSpace: "nowrap",
  },
});

type SubfoldersProps = {
  subfolders: BookmarkFolder["subfolders"];
  xstyle?: stylex.StyleXStyles;
};

/** The folders inside a folder, as a tree: each opens in place to show its bookmarks and the folders inside it. */
export function Subfolders({ subfolders, xstyle }: SubfoldersProps) {
  const { isSearchActive } = useBookmarkContext();

  if (isSearchActive || subfolders.length === 0) {
    return null;
  }

  return <SubfolderList subfolders={subfolders} xstyle={xstyle} />;
}

function SubfolderList({ subfolders, xstyle }: SubfoldersProps) {
  return (
    <ul {...stylex.props(styles.list, xstyle)}>
      {subfolders.map((subfolder) => (
        <li key={subfolder.id}>
          <SubfolderNode subfolder={subfolder} />
        </li>
      ))}
    </ul>
  );
}

function SubfolderNode({ subfolder }: { subfolder: BookmarkSubfolder }) {
  const UI_LANGUAGE = useLanguage();
  const { editor, isEditMode } = useBookmarkContext();
  const toggleRef = useRef<HTMLButtonElement | null>(null);
  const titleInputRef = useRef<HTMLInputElement | null>(null);
  const [open, setOpen] = useState(false);
  const hasContent = subfolder.items.length > 0 || subfolder.subfolders.length > 0;
  const isEditing = editor.inlineEditingBookmark?.kind === "folder" && editor.inlineEditingBookmark.id === subfolder.id;

  useEffect(() => {
    if (!isEditing) return;
    titleInputRef.current?.focus();
    titleInputRef.current?.select();
  }, [isEditing]);

  const toggle = (
    <AccordionTrigger
      type="button"
      ref={toggleRef}
      aria-label={`${subfolder.title} ${UI_LANGUAGE.bookmark.toggleFolder}`}
      disabled={!hasContent}
      style={{ minHeight: sizeVars.controlMd, paddingBlock: 0 }}
      xstyle={styles.toggle}
    />
  );

  function handleSubmit(event: SubmitEvent) {
    event.preventDefault();
    void editor.updateCurrentInlineEditor();
  }

  return (
    <Accordion
      xstyle={styles.accordion}
      value={open ? [subfolder.id] : []}
      onValueChange={(value) => setOpen(value.includes(subfolder.id))}
    >
      <AccordionItem xstyle={styles.item} value={subfolder.id}>
        {isEditing ? (
          <div {...stylex.props(styles.folderRow, editorStyles.group, inputFocusStyles.underline)}>
            <form
              {...stylex.props(styles.contents)}
              data-inline-bookmark-editor=""
              data-bookmark-draft=""
              onSubmit={handleSubmit}
            >
              <div {...stylex.props(styles.titleRow)}>
                {toggle}
                <Input
                  variant="inline"
                  aria-label={UI_LANGUAGE.bookmark.folderName}
                  xstyle={styles.input}
                  style={{ fontSize: typo.fontSizeSm }}
                  ref={titleInputRef}
                  value={editor.inlineTitle}
                  onChange={(event) => editor.setInlineTitle(event.target.value)}
                />
              </div>
              <ButtonGroup xstyle={editorStyles.actions}>
                <Button
                  aria-label={UI_LANGUAGE.bookmark.saveFolder}
                  size="icon"
                  style={{ height: sizeVars.controlSm, width: sizeVars.controlSm }}
                  title={UI_LANGUAGE.bookmark.saveFolder}
                  type="button"
                  variant="ghost"
                  onMouseDown={stopInteraction}
                  onClick={(event) => {
                    stopInteraction(event);
                    void editor.updateCurrentInlineEditor();
                  }}
                >
                  <CheckIcon {...stylex.props(styles.icon)} />
                </Button>
                <Button
                  aria-label={UI_LANGUAGE.bookmark.cancel}
                  size="icon"
                  style={{ height: sizeVars.controlSm, width: sizeVars.controlSm }}
                  title={UI_LANGUAGE.bookmark.cancel}
                  type="button"
                  variant="ghost"
                  onMouseDown={stopInteraction}
                  onClick={(event) => {
                    stopInteraction(event);
                    editor.cancelInlineEditor();
                  }}
                >
                  <XIcon {...stylex.props(styles.icon)} />
                </Button>
              </ButtonGroup>
              {editor.hasSaveError ? <SaveError /> : null}
            </form>
          </div>
        ) : (
          <div {...stylex.props(styles.folderRow)}>
            <div {...stylex.props(styles.titleRow)}>
              {toggle}
              <button
                type="button"
                tabIndex={-1}
                disabled={!hasContent && !isEditMode}
                {...stylex.props(styles.titleButton)}
                onClick={() => {
                  if (isEditMode) editor.openInlineFolderEditor(subfolder);
                  else toggleRef.current?.click();
                }}
              >
                <span {...stylex.props(styles.folderTitle)}>{subfolder.title}</span>
              </button>
            </div>
            <div {...stylex.props(styles.actions)}>
              <FolderActionsMenu
                title={subfolder.title}
                onEdit={() => editor.openInlineFolderEditor(subfolder)}
                onDelete={() => void deleteFolder(subfolder).catch(notifyError)}
              />
            </div>
          </div>
        )}
        <AccordionContent xstyle={styles.content}>
          <ul {...stylex.props(styles.list)}>
            {subfolder.items.map((item) => (
              <li key={item.id}>
                <SubfolderBookmark item={item} />
              </li>
            ))}
          </ul>
          <SubfolderList subfolders={subfolder.subfolders} />
        </AccordionContent>
      </AccordionItem>
    </Accordion>
  );
}

/** A bookmark inside a folder that is open in place: a plain link, edited and moved after opening the folder. */
function SubfolderBookmark({ item }: { item: BookmarkItem }) {
  const { bookmarkIconMode } = useBookmarkContext();
  const label = deriveItemLabel(item);
  const { icon, iconMarker, showBookmarkIcon } = deriveBookmarkItemView(item, bookmarkIconMode);

  return (
    <BookmarkRow size="xs" xstyle={[rowStyles.inset, styles.row, styles.hover]}>
      <a href={item.url} {...stylex.props(rowStyles.columns, styles.link)}>
        {showBookmarkIcon ? <ItemIcon icon={icon} label={label} marker={iconMarker} /> : <span aria-hidden="true" />}
        <span {...stylex.props(rowStyles.labelInset, styles.title)}>{label}</span>
      </a>
    </BookmarkRow>
  );
}
