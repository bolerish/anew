import { useEffect } from "react";
import { getEditSession } from "~newtab/bookmark/model/edit-session";
import { isKeyboardShortcutTarget } from "~shared/lib/keyboard";

/**
 * Escape opens the settings when nothing else on the page wants it.
 * Editing, an open draft, a menu, a text field, and an earlier handler all take Escape first.
 */
export function useSettingsShortcut(open: boolean, setOpen: (open: boolean) => void) {
  useEffect(() => {
    function openOnEscape(e: KeyboardEvent) {
      if (e.key !== "Escape" || open || e.defaultPrevented || e.isComposing) return;
      if (getEditSession().active || document.querySelector("[data-bookmark-draft]")) return;
      const isSettingsTrigger = e.target instanceof HTMLElement && Boolean(e.target.closest("[data-settings-trigger]"));
      if (isKeyboardShortcutTarget(e.target) && !isSettingsTrigger) return;
      if (document.querySelector('[role="menu"], [role="listbox"]')) return;
      e.preventDefault();
      setOpen(true);
    }
    window.addEventListener("keydown", openOnEscape);
    return () => window.removeEventListener("keydown", openOnEscape);
  }, [open, setOpen]);
}
