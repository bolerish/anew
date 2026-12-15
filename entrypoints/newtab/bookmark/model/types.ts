import { z } from "zod";
export type BookmarkTreeNode = {
  children?: BookmarkTreeNode[];
  id: string;
  index?: number;
  parentId?: string;
  title: string;
  /** Set by Firefox only: `separator` marks a divider, which has a `data:` url and is not a bookmark. */
  type?: string;
  url?: string;
};

export const ROOT_BOOKMARK_ID = "0";

export const bookmarkItemSchema = z.object({
  bookmarkIndex: z.number().int().nonnegative().optional(),
  id: z.string().min(1),
  parentId: z.string().min(1),
  title: z.string(),
  url: z.string(),
});
/** A folder inside a folder, with what it holds, so its section can show it as a tree. */
export type BookmarkSubfolder = {
  /** How many bookmarks are directly in it. */
  count: number;
  id: string;
  items: BookmarkItem[];
  subfolders: BookmarkSubfolder[];
  title: string;
};
const bookmarkSubfolderSchema: z.ZodType<BookmarkSubfolder> = z.lazy(() =>
  z.object({
    count: z.number().int().nonnegative(),
    id: z.string().min(1),
    items: z.array(bookmarkItemSchema),
    subfolders: z.array(bookmarkSubfolderSchema),
    title: z.string(),
  }),
);
export const bookmarkFolderSchema = z.object({
  bookmarkIndex: z.number().int().nonnegative().optional(),
  displayTitle: z.string(),
  id: z.string().min(1),
  parentId: z.string().optional(),
  title: z.string(),
  items: z.array(bookmarkItemSchema),
  subfolders: z.array(bookmarkSubfolderSchema),
});
export type BookmarkItem = z.output<typeof bookmarkItemSchema>;
export type BookmarkFolder = z.output<typeof bookmarkFolderSchema>;

export type BookmarkLocation = {
  depth: number;
  id: string;
  rootTitle: string;
  title: string;
};

export type InlineEditingBookmark = { kind: "folder"; id: string } | { kind: "item"; id: string };

export function isRootBookmarkFolder(folder: Pick<BookmarkFolder, "parentId">): boolean {
  return folder.parentId === ROOT_BOOKMARK_ID;
}
import type { BookmarkIconDisplayMode } from "~shared/config/appearance";

export type { BookmarkIconDisplayMode };
