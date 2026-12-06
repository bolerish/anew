import { useEffect, useEffectEvent } from "react";
import { isKeyboardShortcutTarget } from "~shared/lib/keyboard";

/**
 * The editing keys: E starts editing, Enter saves, and Escape cancels.
 * Keys typed into a control stay with it, except E on a folder's title button.
 */
export function useEditShortcuts({
  settingsOpen,
  enabled,
  isEditMode,
  onBegin,
  onSave,
  onCancel,
}: {
  /** While the settings drawer is open, its keys win and these do nothing. */
  settingsOpen: boolean;
  /** False while another page, such as the feed, is showing: E and Enter then do nothing. */
  enabled: boolean;
  isEditMode: boolean;
  onBegin: () => void;
  onSave: () => void;
  onCancel: () => void;
}) {
  const begin = useEffectEvent(onBegin);
  const save = useEffectEvent(onSave);
  const cancel = useEffectEvent(onCancel);
  useEffect(() => {
    function handleEditShortcut(e: KeyboardEvent) {
      const isEventHandled = settingsOpen || e.defaultPrevented || e.isComposing;
      if (e.key === "Escape") {
        if (!isEventHandled && isEditMode && !document.querySelector("[data-bookmark-draft]")) {
          cancel();
          e.preventDefault();
        }
        return;
      }
      const isFolderEditShortcut =
        e.code === "KeyE" && e.target instanceof HTMLElement && Boolean(e.target.closest("[data-folder-trigger]"));
      const hasModifier = e.metaKey || e.ctrlKey || e.altKey || e.shiftKey;
      const isTargetBlocked = isKeyboardShortcutTarget(e.target) && !isFolderEditShortcut;
      if (isEventHandled || !enabled || e.repeat || hasModifier || isTargetBlocked) return;
      if (e.key === "Enter" && isEditMode) {
        e.preventDefault();
        save();
        return;
      }
      if (e.code === "KeyE") {
        e.preventDefault();
        begin();
      }
    }
    window.addEventListener("keydown", handleEditShortcut);
    return () => window.removeEventListener("keydown", handleEditShortcut);
  }, [settingsOpen, enabled, isEditMode]);
}
