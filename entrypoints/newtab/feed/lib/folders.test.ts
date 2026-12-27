import { expect, test } from "vitest";
import { deriveLocations } from "~newtab/bookmark/lib/tree";
import type { BookmarkTreeNode } from "~newtab/bookmark/model/types";

import { buildSections, countBookmarks, describeViewedFolder, pickViewedFolder } from "./folders";
import { deriveSources } from "./sources";

const mark = (id: string, title: string, url: string): BookmarkTreeNode => ({ id, title, url });
const folder = (id: string, title: string, children: BookmarkTreeNode[]): BookmarkTreeNode => ({ id, title, children });

const tree: BookmarkTreeNode[] = [
  folder("0", "", [
    folder("1", "Bookmarks bar", [
      folder("20", "RSS", [
        mark("21", "A", "https://a.example/rss"),
        folder("30", "Deep", [mark("31", "B", "https://b.example/rss"), folder("35", "Deeper", [])]),
        folder("40", "Empty", []),
      ]),
      folder("50", "News", [mark("51", "C", "https://c.example/rss")]),
    ]),
    folder("2", "Other bookmarks", []),
  ]),
];
const entries = deriveLocations(tree);
const folders = entries.filter((entry) => entry.depth > 0);

test("the flat folder list nests under its root, and a root with no folders is left out", () => {
  const sections = buildSections(entries);
  expect(sections.map((section) => section.root.title)).toEqual(["Bookmarks bar"]);
  const shape = (nodes: (typeof sections)[number]["nodes"]): unknown =>
    nodes.map((node) => [node.folder.title, shape(node.children)]);
  expect(shape(sections[0].nodes)).toEqual([
    [
      "RSS",
      [
        ["Deep", [["Deeper", []]]],
        ["Empty", []],
      ],
    ],
    ["News", []],
  ]);
});

test("a folder counts the bookmarks in its folders too", () => {
  expect(countBookmarks(tree[0].children![0].children![0])).toBe(2);
  expect(countBookmarks(folder("x", "", []))).toBe(0);
});

test("the viewed folder is the remembered one while it exists, else the first chosen, else the first", () => {
  const groups = [{ id: "50", title: "News" }];
  expect(pickViewedFolder(folders, groups, "30")).toBe("30");
  expect(pickViewedFolder(folders, groups, "gone")).toBe("50");
  expect(pickViewedFolder(folders, [], "gone")).toBe("20");
  expect(pickViewedFolder([], [], null)).toBeNull();
});

test("a chosen folder shows its path, the RSS directly in it, and its folders with their counts", () => {
  const sources = deriveSources(tree, ["20"], new Set());
  const viewed = describeViewedFolder(tree, entries, sources, "20");
  expect(viewed?.folder).toEqual({ id: "20", title: "RSS" });
  expect(viewed?.isSource).toBe(true);
  expect(viewed?.path.map((entry) => entry.title)).toEqual(["RSS"]);
  // B is read by the chosen folder, but sits in Deep, so Deep lists it.
  expect(viewed?.feeds.map((feed) => feed.title)).toEqual(["A"]);
  expect(viewed?.subfolders).toEqual([
    { id: "30", title: "Deep", count: 1 },
    { id: "40", title: "Empty", count: 0 },
  ]);
});

test("a folder that is not chosen previews the RSS it would bring in", () => {
  const sources = deriveSources(tree, ["20"], new Set());
  const viewed = describeViewedFolder(tree, entries, sources, "30");
  expect(viewed?.folder).toEqual({ id: "30", title: "Deep" });
  expect(viewed?.isSource).toBe(false);
  expect(viewed?.path.map((entry) => entry.title)).toEqual(["RSS", "Deep"]);
  expect(viewed?.feeds.map((feed) => [feed.title, feed.groupId])).toEqual([["B", "30"]]);
  expect(viewed?.subfolders).toEqual([{ id: "35", title: "Deeper", count: 0 }]);
});

test("a root folder or a missing one is not a folder to view", () => {
  const sources = deriveSources(tree, [], new Set());
  expect(describeViewedFolder(tree, entries, sources, "1")).toBeNull();
  expect(describeViewedFolder(tree, entries, sources, "gone")).toBeNull();
  expect(describeViewedFolder(tree, entries, sources, null)).toBeNull();
});
