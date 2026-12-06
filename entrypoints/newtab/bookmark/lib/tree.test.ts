import { expect, test } from "vitest";

import type { BookmarkTreeNode } from "../model/types";
import { deriveVisibleFolders } from "./tree";

const tree: BookmarkTreeNode[] = [
  {
    id: "0",
    title: "",
    children: [
      {
        id: "1",
        parentId: "0",
        index: 0,
        title: "Bookmarks bar",
        children: [
          { id: "a", parentId: "1", index: 0, title: "A", url: "https://a.example" },
          {
            id: "dev",
            parentId: "1",
            index: 1,
            title: "Dev",
            children: [
              { id: "b", parentId: "dev", index: 0, title: "B", url: "https://b.example" },
              {
                id: "tools",
                parentId: "dev",
                index: 1,
                title: " Tools ",
                children: [
                  { id: "c", parentId: "tools", index: 0, title: "C", url: "https://c.example" },
                  { id: "d", parentId: "tools", index: 1, title: "D", url: "https://d.example" },
                  { id: "deep", parentId: "tools", index: 2, title: "Deep", children: [] },
                ],
              },
              { id: "untitled", parentId: "dev", index: 2, title: "  ", children: [] },
            ],
          },
        ],
      },
    ],
  },
];

test("each folder section lists its subfolders as a tree, in order, with what they hold", () => {
  const [bar, dev] = deriveVisibleFolders(tree, "1");

  // Only the bookmarks directly in a folder are counted, and its own folders are inside it.
  expect(bar.subfolders.map((folder) => [folder.id, folder.count, folder.items.map((item) => item.id)])).toEqual([
    ["dev", 1, ["b"]],
  ]);
  expect(dev.subfolders.map((folder) => [folder.id, folder.title, folder.count])).toEqual([
    ["tools", "Tools", 2],
    ["untitled", "Bookmarks", 0],
  ]);
  const [tools] = dev.subfolders;
  expect(tools.items.map((item) => [item.id, item.parentId])).toEqual([
    ["c", "tools"],
    ["d", "tools"],
  ]);
  expect(tools.subfolders.map((folder) => [folder.id, folder.items, folder.subfolders])).toEqual([["deep", [], []]]);
  // Inside the first section, "dev" holds the same tree as the second section shows for itself.
  expect(bar.subfolders[0].subfolders.map((folder) => folder.id)).toEqual(["tools", "untitled"]);
});

test("an opened subfolder shows as one section with its own subfolders", () => {
  const folders = deriveVisibleFolders(tree, "tools");

  expect(folders.map((folder) => [folder.id, folder.items.length, folder.subfolders.map((entry) => entry.id)])).toEqual(
    [["tools", 2, ["deep"]]],
  );
});
