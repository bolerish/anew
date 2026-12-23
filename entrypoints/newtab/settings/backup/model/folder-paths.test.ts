import { expect, test } from "vitest";
import type { BookmarkTreeNode } from "~newtab/bookmark/model/types";

import { indexFolders } from "./folder-paths";

const folder = (id: string, title: string, children: BookmarkTreeNode[] = []): BookmarkTreeNode => ({
  id,
  title,
  children,
});

test("the same folder has the same path in Chrome and Firefox, whatever the language of the root's title", () => {
  const chrome = indexFolders([folder("0", "", [folder("1", "북마크바", [folder("10", "Dev")])])]);
  const firefox = indexFolders([
    folder("root________", "", [folder("toolbar_____", "Bookmarks Toolbar", [folder("a", "Dev")])]),
  ]);

  expect(chrome.pathOf("10")).toEqual(["bar", "Dev"]);
  expect(firefox.pathOf("a")).toEqual(["bar", "Dev"]);
  expect(firefox.idAt(["bar", "Dev"])).toBe("a");
});

test("a bookmark is not a folder, and a missing path has no folder", () => {
  const index = indexFolders([
    folder("0", "", [folder("1", "Bar", [{ id: "2", title: "Dev", url: "https://dev.example/" }])]),
  ]);
  expect(index.idAt(["bar", "Dev"])).toBeUndefined();
  expect(index.pathOf("2")).toBeUndefined();
});

test("folders that share a path cannot be told apart, so neither has one", () => {
  const index = indexFolders([folder("0", "", [folder("1", "Bar", [folder("10", "Twin"), folder("11", "Twin")])])]);
  expect(index.pathOf("10")).toBeUndefined();
  expect(index.pathOf("11")).toBeUndefined();
  expect(index.idAt(["bar", "Twin"])).toBeUndefined();
});

test("a browser that says which folder is the bookmarks bar needs no known id or title", () => {
  const index = indexFolders([
    {
      id: "0",
      title: "",
      children: [{ id: "x9", title: "Bookmarks Bar", folderType: "bookmarks-bar", children: [folder("a", "Dev")] }],
    },
  ]);
  expect(index.pathOf("a")).toEqual(["bar", "Dev"]);
});
