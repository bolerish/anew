import { deriveLocations, resolveBookmarkNode } from "~newtab/bookmark/lib/tree";
import { ROOT_BOOKMARK_ID, type BookmarkItem, type BookmarkTreeNode } from "~newtab/bookmark/model/types";

import { toWebUrl } from "./text";

export type FeedGroup = { id: string; title: string };
export type FeedSource = {
  /** Normalized address. Cached items and read marks are kept under this key. */
  key: string;
  bookmarkId: string;
  url: string;
  title: string;
  groupId: string;
  disabled: boolean;
};
export type SourceSet = { groups: FeedGroup[]; feeds: FeedSource[] };

/** The bookmark an RSS was read from, for the bookmark API. */
export function toBookmark(feed: FeedSource): BookmarkItem {
  return { id: feed.bookmarkId, parentId: feed.groupId, title: feed.title, url: feed.url };
}

/** Same address regardless of fragment or trailing slash on the path. */
export function normalizeFeedUrl(value: string): string {
  const url = new URL(value);
  url.hash = "";
  if (url.pathname.length > 1) url.pathname = url.pathname.replace(/\/+$/, "");
  return url.href;
}

/**
 * Read the bookmarks of the chosen folders. Each chosen folder is a group; bookmarks in its subfolders belong to
 * it unless that subfolder is chosen too. An address shared by several folders is kept once, in the first.
 */
export function deriveSources(
  tree: readonly BookmarkTreeNode[],
  folderIds: readonly string[],
  disabledKeys: ReadonlySet<string>,
): SourceSet {
  const chosen = new Set(folderIds);
  const groups: FeedGroup[] = [];
  const feeds: FeedSource[] = [];
  const seen = new Set<string>();

  // Depth 0 is the tree's own root and depth 1 holds the browser's roots (Bookmarks bar, Other bookmarks).
  // Those only hold folders, so they cannot be chosen as a source.
  function visit(node: BookmarkTreeNode, group: FeedGroup | null, depth: number) {
    if (node.url !== undefined) {
      const url = group ? toWebUrl(node.url) : null;
      if (!group || !url) return;
      const key = normalizeFeedUrl(url);
      if (seen.has(key)) return;
      seen.add(key);
      feeds.push({
        key,
        bookmarkId: node.id,
        url,
        title: node.title.trim() || new URL(url).hostname,
        groupId: group.id,
        disabled: disabledKeys.has(key),
      });
      return;
    }
    let current = group;
    if (node.id !== ROOT_BOOKMARK_ID && depth >= 2 && chosen.has(node.id)) {
      current = { id: node.id, title: node.title.trim() };
      groups.push(current);
    }
    for (const child of node.children ?? []) visit(child, current, depth + 1);
  }
  for (const root of tree) visit(root, null, 0);
  return { groups, feeds };
}

/** Folder the reader can pick, with its depth for indenting. */
export function listFolders(tree: readonly BookmarkTreeNode[]) {
  return deriveLocations(tree);
}

/** The folder called `name`, ignoring case: a suggestion for the first run. */
export function findFolderIdByName(tree: readonly BookmarkTreeNode[], name: string): string | null {
  const wanted = name.toLowerCase();
  for (const location of deriveLocations(tree)) {
    if (location.depth > 0 && location.title.toLowerCase() === wanted) {
      return resolveBookmarkNode(tree, location.id)?.id ?? null;
    }
  }
  return null;
}
