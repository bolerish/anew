import { expect, test } from "vitest";

import { isRootBookmarkFolder, type BookmarkTreeNode } from "../model/types";
import { deriveLocations, deriveVisibleFolders } from "./tree";

// What Firefox returns from `bookmarks.getTree()`: its own ids, and a divider is a node with a `data:` url.
const firefoxTree: BookmarkTreeNode[] = [
  {
    id: "root________",
    title: "",
    children: [
      { id: "menu________", parentId: "root________", index: 0, title: "Bookmarks Menu", children: [] },
      {
        id: "toolbar_____",
        parentId: "root________",
        index: 1,
        title: "Bookmarks Toolbar",
        children: [
          { id: "a", parentId: "toolbar_____", index: 0, title: "A", url: "https://a.example/" },
          { id: "sep", parentId: "toolbar_____", index: 1, title: "", type: "separator", url: "data:" },
          {
            id: "dev",
            parentId: "toolbar_____",
            index: 2,
            title: "Dev",
            children: [{ id: "b", parentId: "dev", index: 0, title: "B", url: "https://b.example/" }],
          },
        ],
      },
      { id: "unfiled_____", parentId: "root________", index: 2, title: "Other Bookmarks", children: [] },
      { id: "mobile______", parentId: "root________", index: 3, title: "Mobile Bookmarks", children: [] },
    ],
  },
];

test("the top-level folders of a browser with its own root id are the places to read from", () => {
  expect(deriveLocations(firefoxTree).map((location) => location.id)).toEqual([
    "menu________",
    "toolbar_____",
    "dev",
    "unfiled_____",
    "mobile______",
  ]);
});

test("a top-level folder lists its bookmarks and folders, and a divider is not a bookmark", () => {
  const folders = deriveVisibleFolders(firefoxTree, "toolbar_____");

  expect(folders.map((folder) => [folder.displayTitle, folder.items.map((item) => item.title)])).toEqual([
    ["Bookmarks Toolbar", ["A"]],
    ["Dev", ["B"]],
  ]);
});

test("a folder directly under the root cannot be edited, in Chrome or in Firefox", () => {
  expect(isRootBookmarkFolder({ parentId: "0" })).toBe(true);
  expect(isRootBookmarkFolder({ parentId: "root________" })).toBe(true);
  expect(isRootBookmarkFolder({ parentId: "toolbar_____" })).toBe(false);
});
