import { expect, test } from "vitest";
import type { BookmarkTreeNode } from "~newtab/bookmark/model/types";

import { deriveSources, findFolderIdByName, normalizeFeedUrl, toBookmark } from "./sources";
import { selectTimeline } from "./timeline";

const mark = (id: string, title: string, url: string): BookmarkTreeNode => ({ id, title, url });
const folder = (id: string, title: string, children: BookmarkTreeNode[]): BookmarkTreeNode => ({ id, title, children });

const tree: BookmarkTreeNode[] = [
  folder("0", "", [
    folder("1", "Bookmarks bar", [
      mark("10", "Plain", "https://plain.example/"),
      folder("20", "RSS", [
        mark("21", "A", "https://a.example/rss"),
        mark("22", "Not web", "chrome://settings"),
        folder("30", "Deep", [mark("31", "B", "https://b.example/feed#top")]),
      ]),
      folder("40", "News", [mark("41", "A again", "https://a.example/rss/"), mark("42", "C", "https://c.example/rss")]),
    ]),
  ]),
];

test("each chosen folder is a group, and its subfolders belong to it", () => {
  const { groups, feeds } = deriveSources(tree, ["20"], new Set());
  expect(groups).toEqual([{ id: "20", title: "RSS" }]);
  expect(feeds.map((feed) => [feed.title, feed.groupId])).toEqual([
    ["A", "20"],
    ["B", "20"],
  ]);
});

test("a chosen subfolder becomes its own group and an address is kept once", () => {
  const { groups, feeds } = deriveSources(tree, ["20", "30", "40"], new Set());
  expect(groups.map((group) => group.title)).toEqual(["RSS", "Deep", "News"]);
  expect(feeds.map((feed) => [feed.title, feed.groupId])).toEqual([
    ["A", "20"],
    ["B", "30"],
    ["C", "40"],
  ]);
});

test("bookmarks outside the chosen folders are ignored and disabled addresses are flagged", () => {
  const { feeds } = deriveSources(tree, ["40"], new Set([normalizeFeedUrl("https://c.example/rss")]));
  expect(feeds.map((feed) => [feed.title, feed.disabled])).toEqual([
    ["A again", false],
    ["C", true],
  ]);
});

test("a suggested folder is found by name, but not at the top level", () => {
  expect(findFolderIdByName(tree, "rss")).toBe("20");
  expect(findFolderIdByName(tree, "Bookmarks bar")).toBeNull();
  expect(findFolderIdByName(tree, "missing")).toBeNull();
});

test("the timeline skips disabled feeds and can be limited to a group", () => {
  const { feeds } = deriveSources(tree, ["20", "40"], new Set([normalizeFeedUrl("https://c.example/rss")]));
  const item = (id: string, publishedAt: number) => ({
    id,
    title: id,
    url: `https://x.example/${id}`,
    summary: "",
    image: null,
    publishedAt,
  });
  const cache = Object.fromEntries(
    feeds.map((feed, index) => [
      feed.key,
      {
        fetchedAt: 0,
        error: null,
        feedUrl: null,
        etag: null,
        lastModified: null,
        items: [item(feed.title, index + 1)],
      },
    ]),
  );
  expect(selectTimeline(feeds, cache, null).map((entry) => entry.id)).toEqual(["B", "A"]);
  expect(selectTimeline(feeds, cache, "40").map((entry) => entry.id)).toEqual([]);
  expect(selectTimeline(feeds, cache, "20").map((entry) => entry.id)).toEqual(["B", "A"]);
});

test("the browser's own root folders cannot be chosen as a source", () => {
  const { groups, feeds } = deriveSources(tree, ["1", "20"], new Set());
  expect(groups.map((group) => group.id)).toEqual(["20"]);
  expect(feeds.map((feed) => feed.title)).toEqual(["A", "B"]);
});

test("an RSS maps back to the bookmark it was read from", () => {
  const [feed] = deriveSources(tree, ["40"], new Set()).feeds;
  expect(toBookmark(feed)).toEqual({ id: "41", parentId: "40", title: "A again", url: "https://a.example/rss/" });
});
