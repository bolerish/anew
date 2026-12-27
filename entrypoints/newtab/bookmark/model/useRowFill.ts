import { startTransition, useEffect, useEffectEvent, useState } from "react";
import { flushSync } from "react-dom";
import { isKeyboardShortcutTarget } from "~shared/lib/keyboard";

/** Once every row has been built, a page that mounts again, as when editing starts, builds them all at once. */
let hasFilled = false;

/**
 * Lets the page show the bookmarks at its top first, and build the rest right after in a transition, which gives way
 * to typing and clicks.
 *
 * Whatever has to find a bookmark further down calls `fillRows` first. The browser's own ways to get there, such as
 * find in page, the End key, or a drag, are covered here.
 *
 * @returns `isFilled`, and `fillRows`, which builds every row before it returns.
 * @example
 * const { isFilled, fillRows } = useRowFill();
 */
export function useRowFill() {
  const [isFilled, setIsFilled] = useState(hasFilled);

  useEffect(() => {
    if (isFilled) hasFilled = true;
    else startTransition(() => setIsFilled(true));
  }, [isFilled]);

  function fillRows() {
    if (!hasFilled) flushSync(() => setIsFilled(true));
  }

  const fill = useEffectEvent(fillRows);
  useEffect(() => {
    if (isFilled) return;
    function handleKeyDown(e: KeyboardEvent) {
      if (reachesAnyRow(e)) fill();
    }
    function handlePointerDown(e: PointerEvent) {
      if (e.target instanceof Element && e.target.closest("[data-bookmark-drag], [data-id$='-scrollbar']")) fill();
    }
    document.addEventListener("keydown", handleKeyDown, true);
    document.addEventListener("pointerdown", handlePointerDown, true);
    return () => {
      document.removeEventListener("keydown", handleKeyDown, true);
      document.removeEventListener("pointerdown", handlePointerDown, true);
    };
  }, [isFilled]);

  return { isFilled, fillRows };
}

/** Whether the browser may answer this key by searching, selecting, printing, or scrolling to any part of the page. */
function reachesAnyRow(e: KeyboardEvent): boolean {
  if (e.key === "F3") return true;
  const hasCommand = e.metaKey || e.ctrlKey;
  if (hasCommand && ["KeyF", "KeyG", "KeyP"].includes(e.code)) return true;
  if (isKeyboardShortcutTarget(e.target, e.key !== " ")) return false;
  return ["End", "PageDown", " "].includes(e.key) || (hasCommand && ["KeyA", "ArrowDown"].includes(e.code));
}
