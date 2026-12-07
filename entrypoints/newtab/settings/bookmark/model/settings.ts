import { useStorageValue } from "~shared/hooks/useStorageValue";
import { notifyError } from "~shared/lib/notify-error";
import { updateStoredValue } from "~shared/lib/write-lock";

import { storage } from "#imports";

import { getEditSession, stageBookmarkSettings } from "../../../bookmark/model/edit-session";
import { compactLayout } from "../lib/layout";
import {
  storedSettingsSchema,
  type BookmarkSettings,
  type ColumnLayout,
  type FolderDisplay,
  type FolderView,
} from "./schema";

export const defaults: BookmarkSettings = { folderViews: {}, layouts: {}, defaultView: "list", initialColumns: 1 };
export const bookmarkSettingsStorage = storage.defineItem<BookmarkSettings>("local:newtab:settings:bookmarks:v1", {
  fallback: defaults,
});
let initialSettings = defaults;
export async function loadInitialBookmarkSettings() {
  initialSettings = sanitizeBookmarkSettings(await bookmarkSettingsStorage.getValue());
}
export function getInitialBookmarkSettings() {
  return initialSettings;
}
/** The saved bookmark settings, kept current as they change. */
export function useBookmarkSettings(): BookmarkSettings {
  return sanitizeBookmarkSettings(useStorageValue(bookmarkSettingsStorage, getInitialBookmarkSettings));
}
export function sanitizeBookmarkSettings(value: unknown): BookmarkSettings {
  const input = storedSettingsSchema.parse(value);
  const folderViews: Record<string, FolderView> = {};
  const folderDisplays: Record<string, FolderDisplay> = {};
  const layouts: Record<string, ColumnLayout> = {};
  for (const [id, view] of Object.entries(input.folderViews)) {
    if (view) folderViews[id] = view;
  }
  for (const [id, display] of Object.entries(input.folderDisplays)) {
    if (display) folderDisplays[id] = display;
  }
  for (const [id, layout] of Object.entries(input.layouts)) {
    if (!layout) continue;
    const columns: string[][] = [];
    const widths: number[] = [];
    const rows: number[] = [];
    for (const [index, column] of layout.columns.entries()) {
      if (!column) continue;
      columns.push(column);
      widths.push(layout.widths[index] ?? 1);
      rows.push(layout.rows[index] ?? 0);
    }
    if (columns.length) layouts[id] = compactLayout(columns, widths, rows);
  }
  return {
    ...(Object.keys(folderDisplays).length ? { folderDisplays } : {}),
    folderViews,
    layouts,
    defaultView: input.defaultView === "icons" || input.view === "icons" ? "icons" : "list",
    initialColumns: input.initialColumns === 2 || input.columns === 2 ? 2 : 1,
  };
}

export async function setFolderView(id: string, view: FolderView) {
  await updateBookmarkSettings((current) => ({ ...current, folderViews: { ...current.folderViews, [id]: view } }));
}
export async function setFolderDisplay(id: string, display: FolderDisplay) {
  await updateBookmarkSettings((current) => ({
    ...current,
    folderDisplays: { ...current.folderDisplays, [id]: display },
  }));
}
export async function saveColumnLayout(id: string, layout: ColumnLayout) {
  await updateBookmarkSettings((current) => ({ ...current, layouts: { ...current.layouts, [id]: layout } }));
}
async function updateBookmarkSettings(update: (current: BookmarkSettings) => BookmarkSettings) {
  try {
    const draft = getEditSession().draft;
    if (draft && stageBookmarkSettings(sanitizeBookmarkSettings(update(draft.settings)))) return;
    await updateStoredValue(bookmarkSettingsStorage, (current) =>
      sanitizeBookmarkSettings(update(sanitizeBookmarkSettings(current))),
    );
  } catch (error) {
    await notifyError(error);
  }
}

/** Merge only this editing session's changes; the caller holds the Min write lock. */
export async function saveEditedBookmarkSettings(settings: BookmarkSettings, base: BookmarkSettings) {
  const current = sanitizeBookmarkSettings(await bookmarkSettingsStorage.getValue());
  current.folderViews = mergeEditedEntries(current.folderViews, base.folderViews, settings.folderViews);
  current.folderDisplays = mergeEditedEntries(
    current.folderDisplays ?? {},
    base.folderDisplays ?? {},
    settings.folderDisplays ?? {},
  );
  current.layouts = mergeEditedEntries(current.layouts, base.layouts, settings.layouts);
  if (settings.defaultView !== base.defaultView) current.defaultView = settings.defaultView;
  if (settings.initialColumns !== base.initialColumns) current.initialColumns = settings.initialColumns;
  await bookmarkSettingsStorage.setValue(sanitizeBookmarkSettings(current));
}

function mergeEditedEntries<T>(
  current: Record<string, T>,
  before: Record<string, T>,
  after: Record<string, T>,
): Record<string, T> {
  const merged = { ...current };
  for (const id of new Set([...Object.keys(before), ...Object.keys(after)])) {
    if (JSON.stringify(before[id]) === JSON.stringify(after[id])) continue;
    if (Object.hasOwn(after, id)) merged[id] = after[id];
    else delete merged[id];
  }
  return merged;
}
