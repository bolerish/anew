import { useEffect, useRef } from "react";

import { sanitizeView, saveView, type View } from "./view";

/**
 * Switching between the bookmarks and the reader is a step in the browser history, so back and forward move
 * between them. The view being shown is still the one that is saved for the next new tab.
 */
export function useViewHistory(view: View) {
  // The first history entry is the view the page opened with.
  const opened = useRef(view);
  useEffect(() => {
    if (window.history.state?.view === undefined) {
      window.history.replaceState({ ...window.history.state, view: opened.current }, "");
    }
    function restore(event: PopStateEvent) {
      void saveView(sanitizeView(event.state?.view ?? opened.current));
    }
    window.addEventListener("popstate", restore);
    return () => window.removeEventListener("popstate", restore);
  }, []);

  return function changeView(next: View) {
    if (next === view) return;
    window.history.pushState({ view: next }, "");
    void saveView(next);
  };
}
