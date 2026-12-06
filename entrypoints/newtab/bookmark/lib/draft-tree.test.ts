import { expect, test } from "vitest";

import type { BookmarkTreeNode } from "../model/types";
import { applyCommand, fingerprint, resolveCreatedNodes, sanitizeTitle } from "./draft-tree";

const tree: BookmarkTreeNode[] = [
  {
    id: "1",
    title: "Bar",
    children: [
      { id: "a", index: 0, parentId: "1", title: "A", url: "https://a.com" },
      { id: "b", index: 1, parentId: "1", title: "B", url: "https://b.com" },
      { id: "f", index: 2, parentId: "1", title: "F", children: [] },
    ],
  },
];
const layout = (nodes: readonly BookmarkTreeNode[]): unknown[] =>
  nodes.map(({ id, index, parentId, children }) =>
    children ? [id, index, parentId, layout(children)] : [id, index, parentId],
  );

test("create inserts at the index, or last, and a folder gets children", () => {
  const withFolder = applyCommand(tree, { type: "create", id: "t", input: { parentId: "1", index: 1, title: "T" } });
  expect(layout(withFolder[0].children!)).toEqual([
    ["a", 0, "1"],
    ["t", 1, "1", []],
    ["b", 2, "1"],
    ["f", 3, "1", []],
  ]);
  const withLink = applyCommand(withFolder, {
    type: "create",
    id: "l",
    input: { parentId: "t", title: "L", url: "x" },
  });
  expect(withLink[0].children![1].children).toEqual([{ id: "l", index: 0, parentId: "t", title: "L", url: "x" }]);
  expect(tree[0].children).toHaveLength(3);
});

test("update, move, and remove return a new tree and keep the input", () => {
  const before = structuredClone(tree);
  expect(applyCommand(tree, { type: "update", id: "a", input: { title: "A2" } })[0].children![0].title).toBe("A2");
  expect(layout(applyCommand(tree, { type: "move", id: "a", input: { parentId: "f" } })[0].children!)).toEqual([
    ["b", 0, "1"],
    ["f", 1, "1", [["a", 0, "f"]]],
  ]);
  expect(layout(applyCommand(tree, { type: "remove", id: "f", folder: true })[0].children!)).toEqual([
    ["a", 0, "1"],
    ["b", 1, "1"],
  ]);
  expect(tree).toEqual(before);
});

test("a same-folder move reads the index against the order before the move", () => {
  const order = (index?: number) =>
    applyCommand(tree, { type: "move", id: "a", input: { parentId: "1", index } })[0].children!.map(({ id }) => id);
  expect(order(2)).toEqual(["b", "a", "f"]);
  expect(order(3)).toEqual(["b", "f", "a"]);
  expect(order()).toEqual(["b", "f", "a"]);
});

test("commands on missing nodes or invalid destinations throw", () => {
  expect(() => applyCommand(tree, { type: "create", id: "t", input: { parentId: "x", title: "T" } })).toThrow(
    "Bookmark folder no longer exists.",
  );
  expect(() => applyCommand(tree, { type: "remove", id: "x", folder: false })).toThrow("Bookmark no longer exists.");
  expect(() => applyCommand(tree, { type: "move", id: "1", input: { parentId: "f" } })).toThrow(
    "Bookmark folder no longer exists.",
  );
  expect(() => applyCommand(tree, { type: "move", id: "f", input: { parentId: "a" } })).toThrow("Invalid destination.");
  expect(() => applyCommand(tree, { type: "move", id: "f", input: { parentId: "f" } })).toThrow("Invalid destination.");
});

test("sanitizeTitle puts the title on one line and leaves other commands alone", () => {
  const command = { type: "update", id: "a", input: { title: "A\tB\nC\u2028D" } } as const;
  expect(sanitizeTitle(command)).toEqual({ type: "update", id: "a", input: { title: "A B C D" } });
  expect(command.input.title).toBe("A\tB\nC\u2028D");
  const remove = { type: "remove", id: "a", folder: false } as const;
  expect(sanitizeTitle(remove)).toBe(remove);
});

test("fingerprint ignores browser metadata and tracks content and order", () => {
  const withMetadata = [{ ...tree[0], dateAdded: 1, syncing: false }];
  expect(fingerprint(withMetadata)).toBe(fingerprint(tree));
  expect(fingerprint(applyCommand(tree, { type: "move", id: "b", input: { parentId: "1", index: 0 } }))).not.toBe(
    fingerprint(tree),
  );
});

test("resolveCreatedNodes swaps temporary ids for the browser's ids", () => {
  const draft = applyCommand(applyCommand(tree, { type: "create", id: "t", input: { parentId: "1", title: "T" } }), {
    type: "move",
    id: "a",
    input: { parentId: "t" },
  });
  const resolved = resolveCreatedNodes(draft, new Map([["t", "9"]]));
  expect(layout(resolved[0].children!)).toEqual([
    ["b", 0, "1"],
    ["f", 1, "1", []],
    ["9", 2, "1", [["a", 0, "9"]]],
  ]);
});
