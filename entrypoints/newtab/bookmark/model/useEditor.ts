import { useEffect, useEffectEvent, useRef, useState } from "react";

import { updateItem, updateTitle } from "../api/update";
import { canNormalizeUrl } from "../lib/url";
import { isRootBookmarkFolder, type BookmarkFolder, type BookmarkItem, type InlineEditingBookmark } from "./types";
import { findRow } from "./useRowFill";

/** What the title editor needs of a folder: a folder of a section, or one listed inside another. */
type EditableFolder = Pick<BookmarkFolder, "id" | "parentId" | "title">;

type CurrentInlineEditor =
  | { kind: "folder"; id: string; folder: EditableFolder }
  | { kind: "item"; id: string; item: BookmarkItem };

export function useEditor() {
  const [inlineEditingBookmark, setInlineEditingBookmark] = useState<InlineEditingBookmark | null>(null);
  const [hasSaveError, setHasSaveError] = useState(false);
  const saving = useRef(false);
  const [inlineTitle, setInlineTitle] = useState("");
  const [inlineUrl, setInlineUrl] = useState("");
  const currentInlineEditorRef = useRef<CurrentInlineEditor | null>(null);
  async function updateCurrentInlineEditor() {
    const currentInlineEditor = currentInlineEditorRef.current;

    if (!currentInlineEditor || saving.current) {
      return;
    }

    saving.current = true;
    setHasSaveError(false);
    try {
      if (currentInlineEditor.kind === "folder") {
        await updateCurrentFolderTitle(currentInlineEditor.folder, currentInlineEditor);
        return;
      }

      await updateCurrentItem(currentInlineEditor.item, currentInlineEditor);
    } catch (error) {
      console.error("[min] Could not save bookmark", error);
      if (isSameInlineEditingBookmark(currentInlineEditorRef.current, currentInlineEditor)) setHasSaveError(true);
    } finally {
      saving.current = false;
    }
  }
  const save = useEffectEvent(updateCurrentInlineEditor);
  const cancel = useEffectEvent(closeInlineEditor);

  useEffect(() => {
    function handleDocumentKeyDown(e: globalThis.KeyboardEvent) {
      if (!currentInlineEditorRef.current) {
        return;
      }

      if (e.isComposing) return;
      if (e.key === "Enter") {
        if (
          !(e.target instanceof Element) ||
          !e.target.closest("[data-inline-bookmark-editor]") ||
          e.target.closest("button")
        )
          return;
        e.preventDefault();
        void save();
        return;
      }

      if (e.key === "Escape") {
        e.preventDefault();
        cancel();
      }
    }

    document.addEventListener("keydown", handleDocumentKeyDown);

    return () => {
      document.removeEventListener("keydown", handleDocumentKeyDown);
    };
  }, []);

  function openInlineFolderEditor(folder: EditableFolder) {
    if (isRootBookmarkFolder(folder)) {
      return;
    }

    setInlineEditingBookmarkState({ kind: "folder", id: folder.id, folder });
    setInlineTitle(folder.title);
    setInlineUrl("");
  }

  function openInlineItemEditor(item: BookmarkItem) {
    setInlineEditingBookmarkState({ kind: "item", id: item.id, item });
    setInlineTitle(item.title);
    setInlineUrl(item.url);
  }

  async function updateCurrentFolderTitle(folder: EditableFolder, currentInlineEditor: InlineEditingBookmark) {
    const title = inlineTitle.trim();

    if (!title) {
      closeInlineEditorIfCurrent(currentInlineEditor);
      return;
    }

    await updateTitle(folder.id, title);
    closeInlineEditorIfCurrent(currentInlineEditor);
  }

  async function updateCurrentItem(item: BookmarkItem, currentInlineEditor: InlineEditingBookmark) {
    const title = inlineTitle.trim();
    const url = inlineUrl.trim();

    if (!canNormalizeUrl(url)) {
      return;
    }

    await updateItem(item, {
      title: title || item.title,
      url,
    });
    closeInlineEditorIfCurrent(currentInlineEditor);
  }

  function closeInlineEditor() {
    const current = currentInlineEditorRef.current;
    const prefix = current?.kind === "item" ? "bookmark" : "folder";
    const targetId = current ? (`${prefix}-${current.id}` as const) : null;
    dropInlineEditor();
    // Back to the bookmark's link or the folder's title. The drag handle comes first in the row, so the first
    // button there would show the handle and its menu as if they were chosen. A tile of the grid keeps the focus
    // away: its form is a popover, and a ring around the tile after Escape reads as a leftover of the form.
    if (targetId)
      requestAnimationFrame(() => {
        const target = findRow(targetId);
        if (target?.hasAttribute("data-form-popover")) return;
        target?.querySelector<HTMLElement>("a[href], [data-folder-trigger]")?.focus({ preventScroll: true });
      });
  }

  /** Closes the form and leaves the focus where it is. */
  function dropInlineEditor() {
    setInlineEditingBookmarkState(null);
    setInlineTitle("");
    setInlineUrl("");
  }

  function setInlineEditingBookmarkState(bookmark: CurrentInlineEditor | null) {
    setHasSaveError(false);
    currentInlineEditorRef.current = bookmark;
    setInlineEditingBookmark(bookmark && { kind: bookmark.kind, id: bookmark.id });
  }

  function closeInlineEditorIfCurrent(bookmark: InlineEditingBookmark) {
    if (!isSameInlineEditingBookmark(currentInlineEditorRef.current, bookmark)) {
      return;
    }

    closeInlineEditor();
  }

  return {
    hasSaveError,
    cancelInlineEditor: closeInlineEditor,
    dropInlineEditor,
    openInlineFolderEditor,
    openInlineItemEditor,
    inlineEditingBookmark,
    inlineTitle,
    inlineUrl,
    updateCurrentInlineEditor,
    setInlineTitle,
    setInlineUrl,
  };
}

function isSameInlineEditingBookmark(left: InlineEditingBookmark | null, right: InlineEditingBookmark): boolean {
  return left?.kind === right.kind && left.id === right.id;
}
