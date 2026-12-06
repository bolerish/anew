import { resolveBookmarkNode } from "~newtab/bookmark/lib/tree";
import type { BookmarkTreeNode } from "~newtab/bookmark/model/types";

import { deriveSources, type FeedGroup, type FeedSource, type SourceSet } from "./sources";

/** A folder of the bookmark tree, listed with the depth the tree gives it (the browser's root folders are 0). */
export type FolderEntry = { id: string; title: string; depth: number };
export type FolderNode = { folder: FolderEntry; children: FolderNode[] };
export type FolderSection = { root: FolderEntry; nodes: FolderNode[] };

/** The flat, depth-first list as a tree: each root folder heads a section, and the folders under it nest. */
export function buildSections(entries: readonly FolderEntry[]): FolderSection[] {
  const sections: FolderSection[] = [];
  const path: FolderNode[] = [];
  for (const entry of entries) {
    if (entry.depth === 0) {
      sections.push({ root: entry, nodes: [] });
      path.length = 0;
      continue;
    }
    const section = sections.at(-1);
    if (!section) continue;
    const node: FolderNode = { folder: entry, children: [] };
    path.length = entry.depth - 1;
    const parent = path.at(-1);
    (parent ? parent.children : section.nodes).push(node);
    path.push(node);
  }
  // A root with no folders under it has nothing to show.
  return sections.filter((section) => section.nodes.length > 0);
}

/** Every bookmark in a folder, the ones in its folders included. */
export function countBookmarks(node: BookmarkTreeNode): number {
  let count = 0;
  for (const child of node.children ?? []) count += child.url === undefined ? countBookmarks(child) : 1;
  return count;
}

/** The folder to open: the one viewed last while it still exists, else the first chosen one, else the first. */
export function pickViewedFolder(
  folders: readonly FolderEntry[],
  groups: readonly FeedGroup[],
  remembered: string | null,
): string | null {
  return folders.some((folder) => folder.id === remembered) ? remembered : (groups[0]?.id ?? folders[0]?.id ?? null);
}

export type ViewedFolder = {
  /** The chosen folder's group, or the folder's own id and title when it is not chosen. */
  folder: FeedGroup;
  isSource: boolean;
  /** The way down to the folder, from the folder at the top of its section. */
  path: FolderEntry[];
  /** The RSS directly in the folder. */
  feeds: FeedSource[];
  /** The folders directly in the folder, with their raw titles and how many bookmarks each holds. */
  subfolders: { id: string; title: string; count: number }[];
};

/** What the open folder of the sources dialog shows, or null when `viewedId` is not a folder that can be picked. */
export function describeViewedFolder(
  tree: readonly BookmarkTreeNode[],
  entries: readonly FolderEntry[],
  sources: SourceSet,
  viewedId: string | null,
): ViewedFolder | null {
  const viewed = entries.find((entry) => entry.depth > 0 && entry.id === viewedId);
  if (!viewed) return null;
  const path: FolderEntry[] = [];
  let pathDepth = Infinity;
  for (let index = entries.findIndex((entry) => entry.id === viewedId); index >= 0; index--) {
    const entry = entries[index];
    if (entry.depth > 0 && entry.depth < pathDepth) {
      path.unshift(entry);
      pathDepth = entry.depth;
    }
  }
  const group = sources.groups.find((candidate) => candidate.id === viewedId);
  // The open folder lists the bookmarks that are directly in it. Folders inside it are rows above them, and
  // their bookmarks are not mixed in, although a chosen folder still reads them.
  const node = resolveBookmarkNode(tree, viewedId);
  const directIds = new Set((node?.children ?? []).filter((child) => child.url !== undefined).map((child) => child.id));
  // A folder that is not chosen yet lists the bookmarks it would bring in, and they can be managed all the same.
  const feeds = (
    group
      ? sources.feeds.filter((feed) => feed.groupId === group.id)
      : deriveSources(tree, [viewed.id], new Set()).feeds
  ).filter((feed) => directIds.has(feed.bookmarkId));
  const subfolders = (node?.children ?? [])
    .filter((child) => child.children !== undefined)
    .map((child) => ({ id: child.id, title: child.title, count: countBookmarks(child) }));
  return {
    folder: group ?? { id: viewed.id, title: viewed.title },
    isSource: group !== undefined,
    path,
    feeds,
    subfolders,
  };
}
