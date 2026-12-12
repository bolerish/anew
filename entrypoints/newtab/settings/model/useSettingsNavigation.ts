import { useEffect } from "react";
import { useStack } from "~shared/ui/stack/useStack";

export type SettingsPage =
  | "theme"
  | "text"
  | "layout"
  | "dateTime"
  | "search"
  | "rss"
  | "language"
  | "motion"
  | "weather"
  | "wallpaper";

/**
 * Keeps the settings stack in step with the browser history, so back and forward move between settings pages.
 *
 * @returns The settings stack, and `navigate`, which opens a page as a new history entry.
 * @example
 * const { stack, navigate } = useSettingsNavigation();
 * navigate("theme");
 */
export function useSettingsNavigation() {
  const stack = useStack<Record<"home" | SettingsPage, Record<string, never>>>({
    id: "settings-stack",
    initial: { step: "home", context: {} },
  });
  useEffect(() => {
    function restoreSettings() {
      const index = window.history.state?.minSettingsIndex ?? 0;
      if (Number.isInteger(index) && index !== stack.index) void stack.history.go(index - stack.index);
    }
    window.addEventListener("popstate", restoreSettings);
    return () => window.removeEventListener("popstate", restoreSettings);
  }, [stack.index, stack.history]);
  function navigate(page: SettingsPage) {
    window.history.pushState({ ...window.history.state, minSettingsIndex: stack.index + 1 }, "");
    void stack.history.push(page, {});
  }
  return { stack, navigate };
}
