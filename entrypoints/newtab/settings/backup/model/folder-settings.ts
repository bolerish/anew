import { z } from "zod";
import type { BookmarkSettings, ColumnLayout, FolderDisplay, FolderView } from "~newtab/settings/bookmark/model/schema";
import { updateStoredValue } from "~shared/lib/write-lock";

import { browser } from "#imports";

import { sanitizeSources, sourcesStorage } from "../../../feed/model/store";
import { bookmarkSettingsStorage, sanitizeBookmarkSettings } from "../../bookmark/model/settings";
import { indexFolders, type FolderIndex, type FolderPath } from "./folder-paths";

const pathSchema = z.array(z.string());

const folderSchema = z.object({
  path: pathSchema,
  // Checked like stored values when they are put into the settings.
  view: z.unknown().optional(),
  display: z.unknown().optional(),
  layout: z
    .object({
      columns: z.array(z.array(pathSchema).catch([])),
      widths: z.unknown().optional(),
      rows: z.unknown().optional(),
    })
    .optional()
    .catch(undefined),
});

const bookmarksSchema = z.object({
  defaultView: z.enum(["list", "icons"]).optional().catch(undefined),
  initialColumns: z
    .union([z.literal(1), z.literal(2)])
    .optional()
    .catch(undefined),
  folders: z.array(folderSchema.nullable().catch(null)).catch([]),
});

const rssSchema = z.object({
  folders: z.array(pathSchema).nullable().catch(null),
  disabled: z.array(z.string()).catch([]),
});

type BackupFolder = {
  path: FolderPath;
  view?: FolderView;
  display?: FolderDisplay;
  layout?: { columns: FolderPath[][]; widths: number[]; rows?: number[] };
};

async function readIndex(): Promise<FolderIndex> {
  return indexFolders(await browser.bookmarks.getTree());
}

/** The paths of the folders that have one, in the order of `ids`. */
function pathsOf(index: FolderIndex, ids: readonly string[]): FolderPath[] {
  const paths: FolderPath[] = [];
  for (const id of ids) {
    const path = index.pathOf(id);
    if (path) paths.push(path);
  }
  return paths;
}

/**
 * The folder-keyed bookmark settings, written by folder path so they can be matched to the same folders in another
 * browser. Settings of folders that have no unique path stay out.
 */
export async function readBookmarkSettings(): Promise<unknown> {
  const [index, stored] = await Promise.all([readIndex(), bookmarkSettingsStorage.getValue()]);
  const settings = sanitizeBookmarkSettings(stored);
  const ids = new Set([
    ...Object.keys(settings.folderViews),
    ...Object.keys(settings.folderDisplays ?? {}),
    ...Object.keys(settings.layouts),
  ]);
  const folders: BackupFolder[] = [];
  for (const id of ids) {
    const path = index.pathOf(id);
    if (!path) continue;
    const layout = settings.layouts[id];
    folders.push({
      path,
      view: settings.folderViews[id],
      display: settings.folderDisplays?.[id],
      layout: layout && {
        ...layout,
        columns: layout.columns.map((column) => pathsOf(index, column)),
      },
    });
  }
  return { defaultView: settings.defaultView, initialColumns: settings.initialColumns, folders };
}

/**
 * Put the folder settings of a backup on the folders of this browser that have the same path.
 *
 * @param value - The `bookmarks` part of a backup file.
 * @returns The paths with no folder here; their settings are left out.
 */
export async function writeBookmarkSettings(value: unknown): Promise<ReadonlySet<string>> {
  const imported = bookmarksSchema.parse(value);
  const index = await readIndex();
  const missing = new Set<string>();
  const find = (path: FolderPath) => {
    const id = index.idAt(path);
    if (id === undefined) missing.add(JSON.stringify(path));
    return id;
  };

  const folderViews: Record<string, unknown> = {};
  const folderDisplays: Record<string, unknown> = {};
  const layouts: Record<string, unknown> = {};
  for (const folder of imported.folders) {
    if (!folder) continue;
    const id = find(folder.path);
    if (id === undefined) continue;
    if (folder.view !== undefined) folderViews[id] = folder.view;
    if (folder.display !== undefined) folderDisplays[id] = folder.display;
    if (folder.layout) {
      const columns = folder.layout.columns.map((column) =>
        column.flatMap((path) => {
          const child = find(path);
          return child === undefined ? [] : [child];
        }),
      );
      layouts[id] = { columns, widths: folder.layout.widths, rows: folder.layout.rows };
    }
  }
  const received = sanitizeBookmarkSettings({ folderViews, folderDisplays, layouts });

  await updateStoredValue(bookmarkSettingsStorage, (stored): BookmarkSettings => {
    const current = sanitizeBookmarkSettings(stored);
    const folderDisplaysMerged = { ...current.folderDisplays, ...received.folderDisplays };
    return sanitizeBookmarkSettings({
      ...current,
      ...(Object.keys(folderDisplaysMerged).length ? { folderDisplays: folderDisplaysMerged } : {}),
      folderViews: { ...current.folderViews, ...received.folderViews },
      layouts: { ...current.layouts, ...received.layouts } satisfies Record<string, ColumnLayout>,
      defaultView: imported.defaultView ?? current.defaultView,
      initialColumns: imported.initialColumns ?? current.initialColumns,
    });
  });
  return missing;
}

/** The folders chosen for RSS, written by folder path, and the feeds switched off. */
export async function readFeedSources(): Promise<unknown> {
  const [index, stored] = await Promise.all([readIndex(), sourcesStorage.getValue()]);
  const sources = sanitizeSources(stored);
  return {
    folders: sources.folderIds && pathsOf(index, sources.folderIds),
    // These are addresses, so they mean the same in every browser.
    disabled: sources.disabled,
  };
}

/**
 * Choose the folders of this browser that have the paths of a backup for RSS. When none of them is here, the folders
 * chosen now stay, so a backup from a different bookmark set does not switch RSS off.
 *
 * @param value - The `rss` part of a backup file.
 * @returns The paths with no folder here.
 */
export async function writeFeedSources(value: unknown): Promise<ReadonlySet<string>> {
  const imported = rssSchema.parse(value);
  const index = await readIndex();
  const missing = new Set<string>();
  const folderIds: string[] = [];
  for (const path of imported.folders ?? []) {
    const id = index.idAt(path);
    if (id === undefined) missing.add(JSON.stringify(path));
    else folderIds.push(id);
  }
  const keepChosen = imported.folders === null || (imported.folders.length > 0 && folderIds.length === 0);
  await updateStoredValue(sourcesStorage, (stored) => {
    const current = sanitizeSources(stored);
    return { folderIds: keepChosen ? current.folderIds : folderIds, disabled: imported.disabled };
  });
  return missing;
}
