import { useEffect } from "react";
import { isKeyboardShortcutTarget } from "~shared/lib/keyboard";

/**
 * The arrow keys of the reader: up and down move within the posts or the folder list, and left and right go from one
 * to the other. The focused element is the selection, so Enter opens a post or chooses a folder by itself.
 */
export function useFeedNavigation() {
  useEffect(() => {
    function handleArrowKey(e: KeyboardEvent) {
      if (!e.key.startsWith("Arrow") || e.defaultPrevented || e.isComposing) return;
      if (e.metaKey || e.ctrlKey || e.altKey || e.shiftKey || isKeyboardShortcutTarget(e.target, true)) return;
      if (document.querySelector('[role="dialog"], [role="alertdialog"], [role="menu"], [role="listbox"]')) return;

      const sidebar = document.querySelector("[data-feed-sidebar]");
      const inSidebar = e.target instanceof Node && Boolean(sidebar?.contains(e.target));
      if (e.key === "ArrowLeft" || e.key === "ArrowRight") {
        if (inSidebar !== (e.key === "ArrowRight")) return;
        const destination = inSidebar
          ? document.querySelector<HTMLElement>("[data-feed-post]")
          : sidebar?.querySelector<HTMLElement>("[aria-current]");
        if (!destination) return;
        e.preventDefault();
        destination.focus();
        return;
      }

      const items = [
        ...(inSidebar
          ? sidebar!.querySelectorAll<HTMLElement>("button")
          : document.querySelectorAll<HTMLElement>("[data-feed-post]")),
      ];
      if (items.length === 0) return;
      // From anywhere else in a post, such as its checkbox or its menu, the arrows move on from that post.
      const post = e.target instanceof Element ? e.target.closest("article")?.querySelector("[data-feed-post]") : null;
      const current = items.findIndex((item) => item === e.target || item === post);
      const step = e.key === "ArrowDown" ? 1 : -1;
      const fromOutside = step === 1 ? 0 : items.length - 1;
      e.preventDefault();
      items[current < 0 ? fromOutside : Math.min(items.length - 1, Math.max(0, current + step))].focus();
    }
    window.addEventListener("keydown", handleArrowKey);
    return () => window.removeEventListener("keydown", handleArrowKey);
  }, []);
}
