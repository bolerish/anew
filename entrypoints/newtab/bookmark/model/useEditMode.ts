import { useState } from "react";
import { useLanguage } from "~shared/lib/preferences";

import { saveEditedBookmarkSettings, useBookmarkSettings } from "../../settings/bookmark/model/settings";
import { getEditSession, useEditSession, beginEditing, saveEditing, cancelEditing } from "./edit-session";
import { useEditShortcuts } from "./useEditShortcuts";
import { useHasDraft } from "./useHasDraft";
import { useUnsavedGuard } from "./useUnsavedGuard";

/** The edit session as the page sees it: its state, its keys, and saving or discarding with the toolbar's focus kept. */
export function useEditMode({
  settingsOpen,
  enabled,
  loadBookmarks,
}: {
  /** While the settings drawer is open, editing keys do nothing. */
  settingsOpen: boolean;
  /** False while another page, such as the feed, is showing: editing keys then do nothing. */
  enabled: boolean;
  loadBookmarks: () => Promise<void>;
}) {
  const UI_LANGUAGE = useLanguage();
  const storedBookmarkSettings = useBookmarkSettings();
  const session = useEditSession();
  const hasDraft = useHasDraft();
  useUnsavedGuard(session.active);
  const [editMessage, setEditMessage] = useState("");
  useEditShortcuts({
    settingsOpen,
    enabled,
    isEditMode: session.active,
    onBegin: () => {
      void beginEditing(storedBookmarkSettings).catch((error) => {
        console.error("[bookmark] Could not start editing", error);
        setEditMessage(UI_LANGUAGE.bookmark.saveError);
      });
    },
    onSave: () => void finishEditing(),
    onCancel: leaveEditing,
  });

  function restoreToolbarFocus() {
    const focused = document.activeElement;
    if (focused instanceof HTMLElement && focused.closest("[data-edit-toolbar]")) {
      document.querySelector<HTMLButtonElement>("[data-settings-trigger]")?.focus();
    }
  }
  async function finishEditing() {
    const draft = document.querySelector<HTMLElement>("[data-bookmark-draft]");
    if (draft) {
      setEditMessage(UI_LANGUAGE.bookmark.finishDraft);
      draft.querySelector<HTMLInputElement>("input")?.focus();
      return;
    }
    try {
      setEditMessage("");
      restoreToolbarFocus();
      await saveEditing(saveEditedBookmarkSettings);
      await loadBookmarks();
    } catch (error) {
      console.error("[bookmark] Could not save editing", error);
      setEditMessage(getEditSession().outdated ? UI_LANGUAGE.bookmark.saveOutdated : UI_LANGUAGE.bookmark.saveError);
    }
  }
  function leaveEditing() {
    cancelEditing();
    setEditMessage("");
    // Part of the edits may be saved, so the page must not go back to the bookmarks from before the save.
    if (session.failed) void loadBookmarks();
  }
  function discardEditing() {
    restoreToolbarFocus();
    leaveEditing();
  }

  return { session, hasDraft, editMessage, finishEditing, discardEditing };
}
