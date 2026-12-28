import { flushSync } from "react-dom";

const waiting = new Set<() => void>();

document.addEventListener("visibilitychange", () => {
  if (document.hidden) return;
  // Drawn before the next frame, so the tab does not show the old theme or language first.
  flushSync(() => {
    for (const run of waiting) {
      waiting.delete(run);
      try {
        run();
      } catch (error) {
        reportError(error);
      }
    }
  });
});

/**
 * Run now, or once when the tab is next shown. All open new tabs share one thread, so work in a hidden tab delays
 * the one in front.
 *
 * @param run What to do. While it waits, asking again with the same function changes nothing.
 * @example
 * const load = () => void loadBookmarks();
 * browser.bookmarks.onChanged.addListener(() => whenVisible(load));
 */
export function whenVisible(run: () => void): void {
  if (document.hidden) waiting.add(run);
  else run();
}

/** Forget a function that waits, as when its component unmounts. */
export function cancelWhenVisible(run: () => void): void {
  waiting.delete(run);
}
