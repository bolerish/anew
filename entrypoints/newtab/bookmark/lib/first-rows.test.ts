import { expect, test } from "vitest";

import type { BookmarkFolder } from "../model/types";
import { pickFirstRows } from "./first-rows";

function createFolder(id: string, count: number): BookmarkFolder {
  const items = Array.from({ length: count }, (_, index) => ({
    id: `${id}-${index}`,
    parentId: id,
    title: `${id} ${index}`,
    url: `https://example.com/${id}/${index}`,
  }));
  return { id, title: id, displayTitle: id, items, subfolders: [] };
}

const page = { height: 900, width: 1200, isCollapsed: () => false, isGrid: () => false };

test("a page that fits is picked whole", () => {
  const picked = pickFirstRows({ ...page, rows: [[[createFolder("a", 5), createFolder("b", 0)]]] });

  expect([...picked]).toEqual([
    ["a", 5],
    ["b", 0],
  ]);
});

test("a long folder is cut below the covered height, and the folders after it are left out", () => {
  const picked = pickFirstRows({ ...page, rows: [[[createFolder("a", 1000), createFolder("b", 5)]]] });

  // A header and 24 rows of 36px each cover 900px.
  expect([...picked]).toEqual([["a", 24]]);
});

test("each column is covered on its own, and a row of columns starts below the tallest one above it", () => {
  const picked = pickFirstRows({
    ...page,
    rows: [[[createFolder("a", 2)], [createFolder("b", 14)]], [[createFolder("c", 100)]], [[createFolder("d", 1)]]],
  });

  expect([...picked]).toEqual([
    ["a", 2],
    ["b", 14],
    ["c", 9],
  ]);
});

test("the bookmarks of a collapsed folder take no room", () => {
  const picked = pickFirstRows({
    ...page,
    isCollapsed: (id) => id === "a",
    rows: [[[createFolder("a", 1000), createFolder("b", 5)]]],
  });

  expect([...picked]).toEqual([
    ["a", 1000],
    ["b", 5],
  ]);
});

test("a grid counts by lines of tiles as wide as the page", () => {
  const picked = pickFirstRows({ ...page, isGrid: () => true, rows: [[[createFolder("a", 1000)]]] });

  // Twelve lines of 72px cover what the header leaves of 900px, at up to 13 tiles of 96px on a line.
  expect([...picked]).toEqual([["a", 12 * 13]]);
});
