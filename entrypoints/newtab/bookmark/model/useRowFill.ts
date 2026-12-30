import { startTransition, useEffect, useState } from "react";
import { flushSync } from "react-dom";
import { isKeyboardShortcutTarget } from "~shared/lib/keyboard";

/** Builds the rows that the page on screen has not built yet. */
let fillRows = () => {};

/**
 * Lets a list show the bookmarks at its top first, and build the rest right after in a transition, which gives way
 * to typing and clicks. Every list that mounts starts this way: a new tab, another source, and the return from RSS.
 *
 * Code that has to reach a row uses `findRow`. The browser's own ways to get there, such as find in page, the End
 * key, or a drag, are covered here.
 *
 * @param startsFilled Builds every row at once. For a list that has to scroll to a row as it mounts.
 * @returns False while the page shows only the bookmarks at its top.
 * @example
 * const isFilled = useRowFill(false);
 */
export function useRowFill(startsFilled: boolean): boolean {
  const [isFilled, setIsFilled] = useState(startsFilled);

  useEffect(() => {
    if (isFilled) return;
    const fill = () => flushSync(() => setIsFilled(true));
    function handleKeyDown(e: KeyboardEvent) {
      if (reachesAnyRow(e)) fill();
    }
    function handlePointerDown(e: PointerEvent) {
      if (e.target instanceof Element && e.target.closest("[data-bookmark-drag], [data-id$='-scrollbar']")) fill();
    }
    fillRows = fill;
    document.addEventListener("keydown", handleKeyDown, true);
    document.addEventListener("pointerdown", handlePointerDown, true);
    startTransition(() => setIsFilled(true));
    return () => {
      fillRows = () => {};
      document.removeEventListener("keydown", handleKeyDown, true);
      document.removeEventListener("pointerdown", handlePointerDown, true);
    };
  }, [isFilled]);

  return isFilled;
}

type RowId = `bookmark-${string}` | `folder-${string}`;

/**
 * Finds the row of a bookmark or a folder. Builds every row first, so none is missed and the page can scroll to it.
 *
 * Call it from an event handler. While rendering or in an effect, use `findBuiltRow`.
 *
 * @returns The row, or null when no row has the id, as in a collapsed folder.
 * @example
 * findRow(`bookmark-${item.id}`)?.querySelector("a")?.focus();
 */
export function findRow(id: RowId): HTMLElement | null {
  fillRows();
  return findBuiltRow(id);
}

/** Finds a row only if the page has built it already. For code that tracks what is on screen and runs again later. */
export function findBuiltRow(id: RowId): HTMLElement | null {
  return document.getElementById(id);
}

/** Whether the browser may answer this key by searching, selecting, printing, or scrolling to any part of the page. */
function reachesAnyRow(e: KeyboardEvent): boolean {
  if (e.key === "F3") return true;
  const hasCommand = e.metaKey || e.ctrlKey;
  if (hasCommand && ["KeyF", "KeyG", "KeyP"].includes(e.code)) return true;
  if (isKeyboardShortcutTarget(e.target, e.key !== " ")) return false;
  return ["End", "PageDown", " "].includes(e.key) || (hasCommand && ["KeyA", "ArrowDown"].includes(e.code));
}
