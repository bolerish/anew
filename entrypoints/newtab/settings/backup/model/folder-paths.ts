import type { BookmarkTreeNode } from "~newtab/bookmark/model/types";

/**
 * The browsers' own top-level folders under names that are the same in every browser and language. Newer Chrome says
 * which folder is which; older Chrome numbers them and Firefox names them. Their titles ("Bookmarks bar", "북마크바")
 * follow the browser's language, so they are the last resort.
 */
const ROOT_FOLDER_TYPES: Readonly<Record<string, string>> = {
  "bookmarks-bar": "bar",
  other: "other",
  mobile: "mobile",
};
const ROOT_FOLDER_NAMES: Readonly<Record<string, string>> = {
  "1": "bar",
  "2": "other",
  "3": "mobile",
  toolbar_____: "bar",
  menu________: "menu",
  unfiled_____: "other",
  mobile______: "mobile",
};

/** A folder written as the names of the folders it sits in, from a top-level folder down to the folder itself. */
export type FolderPath = readonly string[];

export type FolderIndex = {
  /** The path of a folder, or `undefined` when it has none that is unique. */
  pathOf(id: string): FolderPath | undefined;
  /** The folder at a path, or `undefined` when there is none here or two folders share it. */
  idAt(path: FolderPath): string | undefined;
};

function rootFolderName(node: BookmarkTreeNode): string {
  return (node.folderType && ROOT_FOLDER_TYPES[node.folderType]) || ROOT_FOLDER_NAMES[node.id] || node.title;
}

/**
 * Name the folders of a bookmark tree by path. Ids are different in every browser, but the same folder keeps its
 * names, and names do not depend on the order bookmarks were imported in. Folders that share a path with a sibling
 * are left out because nothing tells them apart.
 *
 * @param tree - What `bookmarks.getTree()` returned.
 * @returns Lookups between folder ids and paths.
 */
export function indexFolders(tree: readonly BookmarkTreeNode[]): FolderIndex {
  const pathsById = new Map<string, FolderPath>();
  /** `null` marks a path that more than one folder has. */
  const idsByPath = new Map<string, string | null>();

  function visit(node: BookmarkTreeNode, parent: FolderPath, depth: number) {
    if (node.url !== undefined) return;
    // Depth 0 is the tree's own root, which has no name.
    if (depth > 0) {
      const name = depth === 1 ? rootFolderName(node) : node.title;
      const path = [...parent, name];
      const key = JSON.stringify(path);
      idsByPath.set(key, idsByPath.has(key) ? null : node.id);
      pathsById.set(node.id, path);
      for (const child of node.children ?? []) visit(child, path, depth + 1);
      return;
    }
    for (const child of node.children ?? []) visit(child, parent, depth + 1);
  }
  for (const node of tree) visit(node, [], 0);

  return {
    pathOf: (id) => {
      const path = pathsById.get(id);
      return path && idsByPath.get(JSON.stringify(path)) === id ? path : undefined;
    },
    idAt: (path) => idsByPath.get(JSON.stringify(path)) ?? undefined,
  };
}
