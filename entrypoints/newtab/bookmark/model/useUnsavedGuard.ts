import { useEffect } from "react";

/** Ask before the tab closes or reloads while `active`, so unsaved edits are not lost by accident. */
export function useUnsavedGuard(active: boolean) {
  useEffect(() => {
    function preventLoss(e: BeforeUnloadEvent) {
      if (active) {
        e.preventDefault();
        e.returnValue = "";
      }
    }
    window.addEventListener("beforeunload", preventLoss);
    return () => window.removeEventListener("beforeunload", preventLoss);
  }, [active]);
}
