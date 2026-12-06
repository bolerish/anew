import { storage } from "#imports";

export type View = "bookmarks" | "feeds";

const VIEW_STORAGE_KEY = "local:newtab:view:v1";
export const viewStorage = storage.defineItem<View>(VIEW_STORAGE_KEY, { fallback: "bookmarks" });

let initialView: View = "bookmarks";

export function getInitialView(): View {
  return initialView;
}
export async function loadInitialView() {
  initialView = sanitizeView(await viewStorage.getValue());
}
export function sanitizeView(value: unknown): View {
  return value === "feeds" ? "feeds" : "bookmarks";
}
export async function saveView(view: View) {
  await viewStorage.setValue(view).catch((error: unknown) => console.error("[feed] Could not save the tab", error));
}
