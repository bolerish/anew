import { z } from "zod";
import { bookmarkIconDisplayModeSchema } from "~shared/config/appearance";

export const MAX_FOLDER_HEIGHT_REM = 200;

const folderViewSchema = z.enum(["list", "icons"]);
const folderDisplaySchema = z
  .object({
    icon: bookmarkIconDisplayModeSchema,
    showTitle: z.boolean().catch(true),
    showUrl: z.boolean().catch(false),
    minHeight: z
      .number()
      .positive()
      .transform((height) => Math.min(height, MAX_FOLDER_HEIGHT_REM))
      .optional()
      .catch(undefined),
  })
  .transform(({ icon, showTitle, showUrl, minHeight }) => ({
    icon,
    showTitle: icon !== "original" || showTitle,
    ...(showUrl ? { showUrl } : {}),
    ...(minHeight === undefined ? {} : { minHeight }),
  }));
export type FolderDisplay = Omit<z.output<typeof folderDisplaySchema>, "showUrl"> & { showUrl?: boolean };
export type FolderView = z.output<typeof folderViewSchema>;
export type ColumnLayout = { columns: string[][]; widths: number[]; rows?: number[] };
const storedColumnSchema = z
  .array(z.string().nullable().catch(null))
  .transform((ids) => ids.filter((id) => id !== null));
const storedLayoutSchema = z.object({
  columns: z.array(storedColumnSchema.nullable().catch(null)),
  widths: z.array(z.number().positive().catch(1)).catch([]),
  rows: z.array(z.number().int().nonnegative().catch(0)).catch([]),
});
export const storedSettingsSchema = z
  .object({
    folderViews: z.record(z.string(), folderViewSchema.nullable().catch(null)).catch({}),
    folderDisplays: z.record(z.string(), folderDisplaySchema.nullable().catch(null)).catch({}),
    layouts: z.record(z.string(), storedLayoutSchema.nullable().catch(null)).catch({}),
    defaultView: folderViewSchema.catch("list"),
    view: folderViewSchema.catch("list"),
    initialColumns: z.literal(2).nullable().catch(null),
    columns: z.literal(2).nullable().catch(null),
  })
  .catch(() => ({
    folderViews: {},
    folderDisplays: {},
    layouts: {},
    defaultView: "list" as const,
    view: "list" as const,
    initialColumns: null,
    columns: null,
  }));
export type BookmarkSettings = {
  folderDisplays?: Record<string, FolderDisplay>;
  folderViews: Record<string, FolderView>;
  layouts: Record<string, ColumnLayout>;
  defaultView: FolderView;
  initialColumns: 1 | 2;
};
