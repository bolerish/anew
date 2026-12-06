import { colorVars, motionVars, radiusVars, sizeVars, spacingVars, typo } from "@bolerish/tokens/semantic.stylex";
import { Accordion, AccordionContent, AccordionItem, AccordionTrigger } from "@bolerish/ui/accordion";
import { Button } from "@bolerish/ui/button";
import { Checkbox } from "@bolerish/ui/checkbox";
import { PlusIcon } from "@phosphor-icons/react";
import * as stylex from "@stylexjs/stylex";
import { useState } from "react";
import { deleteFolder } from "~newtab/bookmark/api/update";
import { FolderActionsMenu } from "~newtab/bookmark/ui/FolderActionsMenu";
import { notifyError } from "~shared/lib/notify-error";
import { useLanguage } from "~shared/lib/preferences";

import { AddFolderForm } from "./AddFolderForm";
import { useFolderLabel } from "./messages";
import { RenameFolderForm } from "./RenameFolderForm";

const styles = stylex.create({
  section: {
    margin: 0,
    paddingBlockStart: spacingVars.space3,
    paddingBlockEnd: spacingVars.space1,
    paddingInlineStart: spacingVars.space1,
    color: colorVars.fgSecondary,
    fontSize: typo.fontSizeXs,
    fontWeight: typo.fontWeightSemibold,
    letterSpacing: "0.02em",
  },
  row: {
    display: "flex",
    alignItems: "center",
    gap: spacingVars.space1,
    minHeight: sizeVars.controlMd,
    minWidth: 0,
    paddingInlineStart: spacingVars.space1,
    borderRadius: radiusVars.sm,
    fontSize: typo.fontSizeSm,
    "--folder-actions-opacity": { default: 0, ":hover": 1, ":focus-within": 1 },
  },
  // Shown while the row is hovered or has focus, like the actions of a bookmark.
  actions: {
    display: "flex",
    flexShrink: 0,
    opacity: "var(--folder-actions-opacity, 0)",
    transitionProperty: "opacity",
    transitionDuration: motionVars.durationFast,
  },
  viewed: { backgroundColor: colorVars.interactionSelected },
  accordion: { borderWidth: 0, borderRadius: 0, overflow: "visible" },
  item: { borderBottomWidth: 0 },
  content: {
    paddingBottom: 0,
    paddingInlineEnd: 0,
    // Inside a folder, the checkboxes start where the name of the folder above them starts.
    paddingInlineStart: `calc(${sizeVars.iconLg} + ${spacingVars.space1} * 2)`,
  },
  // Shown while the row is hovered or focused, or being filled in, so the list stays calm. The bookmark page's
  // folders do the same between each other.
  addRow: {
    overflow: "clip",
    height: spacingVars.space2,
    opacity: 0,
    transitionProperty: "height, opacity",
    transitionDuration: motionVars.durationFast,
    ":hover": { height: sizeVars.controlSm, opacity: 1 },
    ":focus-within": { height: sizeVars.controlSm, opacity: 1 },
  },
  addRowOpen: { height: "auto", opacity: 1, overflow: "visible" },
  // The plus lines up with the checkboxes above it: the button's own padding is taken back.
  addButton: { marginInlineStart: `calc(${spacingVars.space1} - ${spacingVars.space3})` },
  addIcon: { width: sizeVars.iconMd, height: sizeVars.iconMd },
  toggle: { width: sizeVars.controlSm, flexShrink: 0, margin: 0 },
  nameButton: {
    appearance: "none",
    display: "flex",
    alignItems: "center",
    gap: spacingVars.space2,
    flex: 1,
    minWidth: 0,
    minHeight: sizeVars.controlMd,
    paddingBlock: 0,
    paddingInline: spacingVars.space1,
    borderWidth: 0,
    backgroundColor: "transparent",
    color: "inherit",
    font: "inherit",
    textAlign: "start",
    cursor: "pointer",
    ":focus-visible": {
      outlineStyle: "solid",
      outlineWidth: sizeVars.focusRing,
      outlineColor: colorVars.strokeFocus,
    },
  },
  ellipsis: { overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap", minWidth: 0 },
  count: { color: colorVars.fgSecondary, fontSize: typo.fontSizeXs, flexShrink: 0 },
});

/** A line under a list of folders that opens a field for a new folder in `parentId`. */
function AddFolderRow({ parentId }: { parentId: string }) {
  const copy = useLanguage().feed;
  const [adding, setAdding] = useState(false);
  return (
    <div {...stylex.props(styles.addRow, adding && styles.addRowOpen)}>
      {adding ? (
        <AddFolderForm parentId={parentId} onClose={() => setAdding(false)} />
      ) : (
        <Button size="sm" variant="ghost" align="start" xstyle={styles.addButton} onClick={() => setAdding(true)}>
          <PlusIcon aria-hidden="true" {...stylex.props(styles.addIcon)} /> {copy.addSource}
        </Button>
      )}
    </div>
  );
}

/** A folder of the bookmark tree, listed with the depth the tree gives it (the browser's root folders are 0). */
export type FolderEntry = { id: string; title: string; depth: number };
type FolderNode = { folder: FolderEntry; children: FolderNode[] };
type FolderSection = { root: FolderEntry; nodes: FolderNode[] };

/** The flat, depth-first list as a tree: each root folder heads a section, and the folders under it nest. */
function buildSections(entries: readonly FolderEntry[]): FolderSection[] {
  const sections: FolderSection[] = [];
  const path: FolderNode[] = [];
  for (const entry of entries) {
    if (entry.depth === 0) {
      sections.push({ root: entry, nodes: [] });
      path.length = 0;
      continue;
    }
    const section = sections.at(-1);
    if (!section) continue;
    const node: FolderNode = { folder: entry, children: [] };
    path.length = entry.depth - 1;
    const parent = path.at(-1);
    (parent ? parent.children : section.nodes).push(node);
    path.push(node);
  }
  // A root with no folders under it has nothing to show.
  return sections.filter((section) => section.nodes.length > 0);
}

type FolderTreeProps = {
  entries: readonly FolderEntry[];
  chosen: ReadonlySet<string>;
  viewedId: string | null;
  /** How many RSS a chosen folder holds; null for a folder that is not chosen. */
  countOf: (id: string) => number | null;
  onChoose: (id: string, chosen: boolean) => void;
  onView: (id: string) => void;
};

/** The folders to pick from. A folder with folders inside opens and closes; one that holds what is chosen or viewed starts open. */
export function FolderTree({ entries, chosen, viewedId, countOf, onChoose, onView }: FolderTreeProps) {
  const copy = useLanguage().feed;
  const folderLabel = useFolderLabel();
  // What the reader opened or closed; every other folder follows `holdsPick`.
  const [toggled, setToggled] = useState<ReadonlyMap<string, boolean>>(new Map());
  const [renamingId, setRenamingId] = useState<string | null>(null);

  function removeFolder(folder: FolderEntry) {
    // A folder that is gone cannot stay chosen.
    if (chosen.has(folder.id)) onChoose(folder.id, false);
    void deleteFolder({ id: folder.id }).catch(notifyError);
  }

  function holdsPick(node: FolderNode): boolean {
    return node.children.some(
      (child) => chosen.has(child.folder.id) || child.folder.id === viewedId || holdsPick(child),
    );
  }

  function renderNode(node: FolderNode) {
    const { folder } = node;
    const count = countOf(folder.id);
    const hasChildren = node.children.length > 0;
    const isOpen = toggled.get(folder.id) ?? holdsPick(node);
    const setOpen = (open: boolean) => setToggled((current) => new Map(current).set(folder.id, open));
    const row =
      renamingId === folder.id ? (
        <RenameFolderForm folder={folder} onClose={() => setRenamingId(null)} />
      ) : (
        <div {...stylex.props(styles.row, folder.id === viewedId && styles.viewed)}>
          <Checkbox
            aria-label={folder.title}
            checked={chosen.has(folder.id)}
            onCheckedChange={(isChosen) => onChoose(folder.id, isChosen === true)}
          />
          <button
            type="button"
            aria-current={folder.id === viewedId ? "true" : undefined}
            aria-expanded={hasChildren ? isOpen : undefined}
            onClick={() => onView(folder.id)}
            // The name and the toggle are one stop for the keyboard: the arrows open and close the folder, as in a tree.
            onKeyDown={(event) => {
              if (!hasChildren || event.altKey || event.ctrlKey || event.metaKey) return;
              if (event.key === "ArrowRight" && !isOpen) setOpen(true);
              else if (event.key === "ArrowLeft" && isOpen) setOpen(false);
              else return;
              event.preventDefault();
            }}
            {...stylex.props(styles.nameButton)}
          >
            <span {...stylex.props(styles.ellipsis)}>{folder.title}</span>
            {count === null ? null : <span {...stylex.props(styles.count)}>{count}</span>}
          </button>
          <div {...stylex.props(styles.actions)}>
            <FolderActionsMenu
              title={folder.title}
              onEdit={() => setRenamingId(folder.id)}
              onDelete={() => removeFolder(folder)}
            />
          </div>
          {hasChildren ? (
            <AccordionTrigger
              type="button"
              tabIndex={-1}
              aria-label={`${copy.subfolders}: ${folder.title}`}
              style={{ minHeight: sizeVars.controlSm, paddingBlock: 0 }}
              xstyle={styles.toggle}
            />
          ) : null}
        </div>
      );
    if (!hasChildren) return <div key={folder.id}>{row}</div>;
    return (
      <Accordion
        key={folder.id}
        xstyle={styles.accordion}
        value={isOpen ? [folder.id] : []}
        onValueChange={(value) => setOpen(value.includes(folder.id))}
      >
        <AccordionItem xstyle={styles.item} value={folder.id}>
          {row}
          <AccordionContent xstyle={styles.content}>
            {node.children.map(renderNode)}
            <AddFolderRow parentId={folder.id} />
          </AccordionContent>
        </AccordionItem>
      </Accordion>
    );
  }

  return buildSections(entries).map((section) => (
    <div key={section.root.id}>
      <h4 {...stylex.props(styles.section)}>{folderLabel(section.root.id, section.root.title)}</h4>
      {section.nodes.map(renderNode)}
      <AddFolderRow parentId={section.root.id} />
    </div>
  ));
}
