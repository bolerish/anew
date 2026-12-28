import { expect, test } from "vitest";

import { bookmarkFolderSchema, bookmarkItemSchema, type BookmarkFolder, type BookmarkSubfolder } from "../model/types";
import { reuseUnchanged } from "./reuse-unchanged";

function createItem(id: string, parentId: string, bookmarkIndex: number) {
  return { bookmarkIndex, id, parentId, title: id, url: `https://${id}.example/` };
}

function createSubfolder(id: string): BookmarkSubfolder {
  return { count: 1, id, items: [createItem(`${id}-note`, id, 0)], subfolders: [], title: id };
}

/** A fresh copy on each call, like each read of the browser's tree. */
function createFolders(): BookmarkFolder[] {
  return ["work", "home"].map((id, bookmarkIndex) => ({
    bookmarkIndex,
    displayTitle: id,
    id,
    items: [createItem(`${id}-wiki`, id, 0), createItem(`${id}-docs`, id, 1)],
    parentId: "1",
    subfolders: [createSubfolder(`${id}-tools`)],
    title: id,
  }));
}

test("a read that changed nothing returns the list that is on the page", () => {
  const previous = createFolders();
  expect(reuseUnchanged(previous, createFolders())).toBe(previous);
});

// The keys come from the schemas, so a field added to a bookmark or folder is covered without a change here.
test.each(Object.keys(bookmarkItemSchema.shape))("a bookmark with another %s is not reused", (key) => {
  const previous = createFolders();
  const next = createFolders();
  next[0].items[0] = { ...next[0].items[0], [key]: "changed" };

  const result = reuseUnchanged(previous, next);
  expect(result).toEqual(next);
  expect(result[0]).not.toBe(previous[0]);
  expect(result[0].items[1]).toBe(previous[0].items[1]);
  expect(result[1]).toBe(previous[1]);
});

test.each(Object.keys(bookmarkFolderSchema.shape))("a folder with another %s is not reused", (key) => {
  const previous = createFolders();
  const next = createFolders();
  next[0] = { ...next[0], [key]: key === "items" || key === "subfolders" ? [] : "changed" };

  const result = reuseUnchanged(previous, next);
  expect(result).toEqual(next);
  expect(result[0]).not.toBe(previous[0]);
  expect(result[1]).toBe(previous[1]);
});

test.each(Object.keys(createSubfolder("tools")))("a folder inside a folder with another %s is not reused", (key) => {
  const previous = createFolders();
  const next = createFolders();
  next[0].subfolders[0] = {
    ...next[0].subfolders[0],
    [key]: key === "items" ? [] : key === "subfolders" ? [createSubfolder("deep")] : "changed",
  };

  const result = reuseUnchanged(previous, next);
  expect(result).toEqual(next);
  expect(result[0]).not.toBe(previous[0]);
  expect(result[0].items).toBe(previous[0].items);
});

test("a reorder, a removal and an addition keep the new order and reuse the bookmarks that did not change", () => {
  const previous = [createItem("a", "work", 0), createItem("b", "work", 1), createItem("c", "work", 2)];
  const next = [createItem("c", "work", 0), createItem("b", "work", 1), createItem("d", "work", 2)];

  const result = reuseUnchanged(previous, next);
  expect(result).toEqual(next);
  expect(result[1]).toBe(previous[1]);
  // One bookmark moved to the end: the list is the same length and still a new list.
  expect(reuseUnchanged(previous, [previous[1], previous[2], previous[0]])).not.toBe(previous);
});

test("a list that holds an id twice settles, so the page cannot render without end", () => {
  const read = () => [createItem("a", "work", 0), createItem("a", "work", 1)];
  const shown = reuseUnchanged([], read());
  expect(reuseUnchanged(shown, read())).toBe(shown);
});
