import { useEffect, useEffectEvent } from "react";
import { isKeyboardShortcutTarget } from "~newtab/bookmark/model/useKeyboardNavigation";

import type { View } from "./view";

/** B opens the bookmarks and R opens the reader, unless the key is meant for something else. */
export function useViewShortcuts(onChange: (view: View) => void, enabled: boolean) {
  const change = useEffectEvent(onChange);
  useEffect(() => {
    function handleViewShortcut(e: KeyboardEvent) {
      if (!enabled || e.defaultPrevented || e.isComposing || e.repeat) return;
      if (e.metaKey || e.ctrlKey || e.altKey || e.shiftKey) return;
      const next = e.code === "KeyB" ? "bookmarks" : e.code === "KeyR" ? "feeds" : null;
      if (!next) return;
      // Buttons keep the shortcut, so it still works right after a tab was clicked; text fields and panels do not.
      if (isKeyboardShortcutTarget(e.target, true)) return;
      if (document.querySelector('[role="dialog"], [role="alertdialog"], [role="menu"], [role="listbox"]')) return;
      e.preventDefault();
      change(next);
    }
    window.addEventListener("keydown", handleViewShortcut);
    return () => window.removeEventListener("keydown", handleViewShortcut);
  }, [enabled]);
}
