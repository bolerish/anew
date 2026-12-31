import { describe, expect, test, vi } from "vitest";
import { browser, type Browser } from "wxt/browser";

import type { BookmarkSettings } from "../../settings/bookmark/model/schema";
import * as session from "./edit-session";
import type { BookmarkTreeNode } from "./types";

import assert from "node:assert/strict";
test("deferred edits, undo/redo, retry after partial save and external conflict", async () => {
  let tree: BookmarkTreeNode[] = [
    {
      id: "0",
      title: "",
      children: [
        {
          id: "1",
          parentId: "0",
          title: "Bar",
          children: [{ id: "a", parentId: "1", title: "Original", url: "https://example.com" }],
        },
      ],
    },
  ];
  const calls: string[] = [];
  let failUpdate = false;
  const children = () => tree[0].children![0].children!;
  const bookmarks = {
    getTree: async () => structuredClone(tree),
    create: async (input: Browser.bookmarks.CreateDetails) => {
      calls.push("create");
      const node = { ...input, title: input.title ?? "", id: `real-${calls.length}` };
      children().push(node);
      return node;
    },
    update: async (id: string, input: Browser.bookmarks.UpdateChanges) => {
      if (failUpdate) throw new Error("offline");
      calls.push("update");
      Object.assign(
        children().find((node) => node.id === id)!,
        input,
      );
    },
    remove: async (id: string) => {
      calls.push("remove");
      tree[0].children![0].children = children().filter((node) => node.id !== id);
    },
  };
  vi.spyOn(browser.bookmarks, "getTree").mockImplementation(async () => structuredClone(tree));
  vi.spyOn(browser.bookmarks, "create").mockImplementation(bookmarks.create);
  vi.spyOn(browser.bookmarks, "update").mockImplementation(async (id, input) => {
    await bookmarks.update(id, input);
    return children().find((node) => node.id === id)!;
  });
  vi.spyOn(browser.bookmarks, "remove").mockImplementation(bookmarks.remove);
  const settings: BookmarkSettings = { folderViews: {}, layouts: {}, defaultView: "list", initialColumns: 1 };
  await session.beginEditing(settings);
  await session.performBookmarkCommand({ type: "update", id: "a", input: { title: "Draft" } });
  assert.equal(children()[0].title, "Original");
  assert.equal(session.getEditSession().draft!.tree[0].children![0].children![0].title, "Draft");
  session.undoEditing();
  assert.equal(session.getEditSession().draft!.tree[0].children![0].children![0].title, "Original");
  session.redoEditing();
  assert.equal(session.getEditSession().draft!.tree[0].children![0].children![0].title, "Draft");
  session.stageBookmarkSettings({ ...settings, folderViews: { a: "icons" } });
  session.cancelEditing();
  assert.equal(calls.length, 0);
  assert.equal(children()[0].title, "Original");
  await session.beginEditing(settings);
  await session.performBookmarkCommand({
    type: "create",
    id: "temp",
    input: { parentId: "1", title: "New", url: "https://example.org" },
  });
  await session.performBookmarkCommand({ type: "update", id: "temp", input: { title: "Renamed" } });
  session.stageBookmarkSettings({ ...settings, folderViews: { temp: "icons" } });
  failUpdate = true;
  await assert.rejects(
    session.saveEditing(async () => {}),
    /offline/,
  );
  assert.equal(session.getEditSession().failed, true);
  failUpdate = false;
  let saved: BookmarkSettings | undefined;
  await session.saveEditing(async (value) => {
    saved = value;
  });
  assert.equal(calls.filter((call) => call === "create").length, 1, "Retry must not create duplicates");
  assert.equal(children()[1].title, "Renamed");
  assert.equal(saved!.folderViews[children()[1].id], "icons");
  await session.beginEditing(settings);
  await session.performBookmarkCommand({ type: "remove", id: "a", folder: false });
  children()[0].title = "External change";
  await assert.rejects(
    session.saveEditing(async () => {}),
    /outside/,
  );
  assert.equal(children()[0].title, "External change");
  session.cancelEditing();

  await session.performBookmarkCommand({ type: "update", id: "a", input: { title: "Normal mode" } });
  assert.equal(children()[0].title, "Normal mode", "Normal-mode changes apply immediately");
  assert.equal(session.getEditSession().active, false);
});

test("same-folder downward moves match Chrome's pre-removal insertion index", async () => {
  const tree: BookmarkTreeNode[] = [
    {
      id: "1",
      title: "Bar",
      children: ["a", "b", "c"].map((id, index) => ({ id, index, parentId: "1", title: id, url: `https://${id}.com` })),
    },
  ];
  vi.spyOn(browser.bookmarks, "getTree").mockImplementation(async () => structuredClone(tree));
  await session.beginEditing({ folderViews: {}, layouts: {}, defaultView: "list", initialColumns: 1 });
  await session.performBookmarkCommand({ type: "move", id: "a", input: { parentId: "1", index: 2 } });
  expect(session.getEditSession().draft!.tree[0].children!.map((node) => node.id)).toEqual(["b", "a", "c"]);
  session.undoEditing();
  await session.performBookmarkCommand({ type: "move", id: "a", input: { parentId: "1", index: 3 } });
  expect(session.getEditSession().draft!.tree[0].children!.map((node) => node.id)).toEqual(["b", "c", "a"]);
  session.cancelEditing();
});

test("two tabs cannot both commit a draft based on the same bookmark tree", async () => {
  const tree: BookmarkTreeNode[] = [
    { id: "1", title: "Bar", children: [{ id: "a", parentId: "1", title: "Original", url: "https://example.com" }] },
  ];
  vi.spyOn(browser.bookmarks, "getTree").mockImplementation(async () => structuredClone(tree));
  vi.spyOn(browser.bookmarks, "update").mockImplementation(async (_id, input) =>
    Object.assign(tree[0].children![0], input),
  );
  vi.resetModules();
  const secondTab = await import("./edit-session");
  const settings: BookmarkSettings = { folderViews: {}, layouts: {}, defaultView: "list", initialColumns: 1 };
  await session.beginEditing(settings);
  await secondTab.beginEditing(settings);
  await session.performBookmarkCommand({ type: "update", id: "a", input: { title: "First tab" } });
  await secondTab.performBookmarkCommand({ type: "update", id: "a", input: { title: "Second tab" } });
  const results = await Promise.allSettled([
    session.saveEditing(async () => {}),
    secondTab.saveEditing(async () => {}),
  ]);
  expect(results.map((result) => result.status)).toEqual(["fulfilled", "rejected"]);
  expect(tree[0].children![0].title).toBe("First tab");
  secondTab.cancelEditing();
});

test.each(["create", "update"] as const)("%s normalized titles survive a settings-save retry", async (type) => {
  const tree: BookmarkTreeNode[] = [
    { id: "1", title: "Bar", children: [{ id: "a", parentId: "1", title: "Original", url: "https://example.com" }] },
  ];
  const normalize = (title: string) => title.replace(/[\n\r\t\u2028\u2029]/g, " ");
  vi.spyOn(browser.bookmarks, "getTree").mockImplementation(async () => structuredClone(tree));
  const create = vi.spyOn(browser.bookmarks, "create").mockImplementation(async (input) => {
    const node = { ...input, id: "real", title: normalize(input.title ?? ""), ...(input.url ? {} : { children: [] }) };
    tree[0].children!.push(node);
    return node;
  });
  vi.spyOn(browser.bookmarks, "update").mockImplementation(async (id, input) =>
    Object.assign(
      tree[0].children!.find((node) => node.id === id)!,
      { ...input, title: normalize(input.title!) },
    ),
  );
  const settings: BookmarkSettings = { folderViews: {}, layouts: {}, defaultView: "list", initialColumns: 1 };
  await session.beginEditing(settings);
  const input = { title: "Tab\tTitle", ...(type === "create" ? { parentId: "1" } : {}) };
  await session.performBookmarkCommand({ type, id: type === "create" ? "temp" : "a", input });
  expect(input.title).toBe("Tab\tTitle");
  session.undoEditing();
  expect(session.getEditSession().draft!.tree[0].children).toHaveLength(1);
  session.redoEditing();
  const save = vi.fn<() => Promise<void>>(async () => {}).mockRejectedValueOnce(new Error("settings failed"));
  await expect(session.saveEditing(save)).rejects.toThrow("settings failed");
  await session.saveEditing(save);
  expect(create).toHaveBeenCalledTimes(type === "create" ? 1 : 0);
  expect(session.getEditSession().active).toBe(false);
  expect(tree[0].children!.at(-1)!.title).toBe("Tab Title");
});

test("draft commands replay on the browser and carry temporary folder ids into saved settings", async () => {
  const bookmark = (id: string, parentId: string, index: number) => ({
    id,
    index,
    parentId,
    title: id.toUpperCase(),
    url: `https://${id}.com`,
  });
  const tree: BookmarkTreeNode[] = [
    {
      id: "0",
      title: "",
      children: [
        {
          id: "1",
          index: 0,
          parentId: "0",
          title: "Bar",
          children: [
            bookmark("a", "1", 0),
            bookmark("b", "1", 1),
            bookmark("c", "1", 2),
            { id: "f", index: 3, parentId: "1", title: "F", children: [bookmark("d", "f", 0)] },
          ],
        },
      ],
    },
  ];
  const findNode = (nodes: BookmarkTreeNode[], id: string): BookmarkTreeNode | undefined => {
    for (const node of nodes) {
      if (node.id === id) return node;
      const child = findNode(node.children ?? [], id);
      if (child) return child;
    }
  };
  const reindex = (parent: BookmarkTreeNode) =>
    parent.children!.forEach((child, index) => Object.assign(child, { index, parentId: parent.id }));
  const detach = (id: string) => {
    const node = findNode(tree, id)!;
    const parent = findNode(tree, node.parentId!)!;
    const index = parent.children!.indexOf(node);
    parent.children!.splice(index, 1);
    reindex(parent);
    return { node, parent, index };
  };
  const calls: unknown[] = [];
  let created = 0;
  vi.spyOn(browser.bookmarks, "getTree").mockImplementation(async () => structuredClone(tree));
  vi.spyOn(browser.bookmarks, "create").mockImplementation(async (input) => {
    calls.push(["create", input]);
    const parent = findNode(tree, input.parentId!)!;
    const node: BookmarkTreeNode = {
      id: `real-${++created}`,
      title: input.title ?? "",
      ...(input.url ? { url: input.url } : { children: [] }),
    };
    parent.children!.splice(input.index ?? parent.children!.length, 0, node);
    reindex(parent);
    return { ...node, syncing: false };
  });
  vi.spyOn(browser.bookmarks, "update").mockImplementation(async (id, input) => {
    calls.push(["update", id, input]);
    return Object.assign(findNode(tree, id)!, input) as Browser.bookmarks.BookmarkTreeNode;
  });
  vi.spyOn(browser.bookmarks, "move").mockImplementation(async (id, destination) => {
    calls.push(["move", id, destination]);
    const { node, parent, index: sourceIndex } = detach(id);
    const target = findNode(tree, destination.parentId!)!;
    let index = destination.index ?? target.children!.length;
    if (target === parent && destination.index !== undefined && sourceIndex < index) index--;
    target.children!.splice(index, 0, node);
    reindex(target);
    return node as Browser.bookmarks.BookmarkTreeNode;
  });
  vi.spyOn(browser.bookmarks, "remove").mockImplementation(async (id) => {
    calls.push(["remove", id]);
    detach(id);
  });
  vi.spyOn(browser.bookmarks, "removeTree").mockImplementation(async (id) => {
    calls.push(["removeTree", id]);
    detach(id);
  });
  const outline = (nodes: readonly BookmarkTreeNode[]): unknown[] =>
    nodes.map((node) => (node.children ? [node.title, outline(node.children)] : node.title));
  const bar = () => session.getEditSession().draft!.tree[0].children![0];
  const settings: BookmarkSettings = { folderViews: {}, layouts: {}, defaultView: "list", initialColumns: 1 };

  await session.beginEditing(settings);
  await session.performBookmarkCommand({
    type: "create",
    id: "temp-folder",
    input: { parentId: "1", index: 1, title: "New\tFolder" },
  });
  await session.performBookmarkCommand({
    type: "create",
    id: "temp-link",
    input: { parentId: "temp-folder", title: "Line\nbreak", url: "https://new.com" },
  });
  await session.performBookmarkCommand({ type: "update", id: "b", input: { title: "B renamed" } });
  await session.performBookmarkCommand({ type: "move", id: "a", input: { parentId: "temp-folder", index: 0 } });
  await session.performBookmarkCommand({ type: "move", id: "temp-folder", input: { parentId: "1", index: 3 } });
  await session.performBookmarkCommand({ type: "remove", id: "f", folder: true });
  await session.performBookmarkCommand({ type: "remove", id: "c", folder: false });

  expect(outline(bar().children!)).toEqual(["B renamed", ["New Folder", ["A", "Line break"]]]);
  for (const [index, child] of bar().children!.entries()) {
    expect(child).toMatchObject({ index, parentId: "1" });
  }
  expect(bar().children![1]).toMatchObject({ id: "temp-folder" });
  expect(bar().children![1].children!.map(({ id, index, parentId }) => ({ id, index, parentId }))).toEqual([
    { id: "a", index: 0, parentId: "temp-folder" },
    { id: "temp-link", index: 1, parentId: "temp-folder" },
  ]);
  expect(session.getEditSession().draft!.commands).toHaveLength(7);
  expect(calls).toEqual([]);

  session.stageBookmarkSettings({
    ...settings,
    folderViews: { "temp-folder": "icons", "1": "list" },
    folderDisplays: { "temp-folder": { icon: "dot", showTitle: true } },
    layouts: {
      "1": { columns: [["temp-folder", "f"], ["b"]], widths: [1, 2] },
      "temp-folder": { columns: [["a"]], widths: [1] },
    },
  });
  let saved: BookmarkSettings | undefined;
  let base: BookmarkSettings | undefined;
  await session.saveEditing(async (value, previous) => {
    saved = value;
    base = previous;
  });

  expect(calls).toEqual([
    ["create", { parentId: "1", index: 1, title: "New Folder" }],
    ["create", { parentId: "real-1", title: "Line break", url: "https://new.com" }],
    ["update", "b", { title: "B renamed" }],
    ["move", "a", { parentId: "real-1", index: 0 }],
    ["move", "real-1", { parentId: "1", index: 3 }],
    ["removeTree", "f"],
    ["remove", "c"],
  ]);
  expect(outline(tree[0].children![0].children!)).toEqual(["B renamed", ["New Folder", ["A", "Line break"]]]);
  expect(saved).toEqual({
    ...settings,
    folderViews: { "real-1": "icons", "1": "list" },
    folderDisplays: { "real-1": { icon: "dot", showTitle: true } },
    layouts: {
      "1": { columns: [["real-1", "f"], ["b"]], widths: [1, 2] },
      "real-1": { columns: [["a"]], widths: [1] },
    },
  });
  expect(base).toEqual(settings);
  expect(session.getEditSession()).toMatchObject({ active: false, busy: false, failed: false, draft: null });

  await session.beginEditing(settings);
  expect(session.getEditSession().active).toBe(true);
  session.cancelEditing();
});

test("invalid draft commands throw and leave the draft unchanged", async () => {
  const tree: BookmarkTreeNode[] = [
    {
      id: "1",
      title: "Bar",
      children: [
        { id: "a", index: 0, parentId: "1", title: "A", url: "https://a.com" },
        { id: "f", index: 1, parentId: "1", title: "F", children: [] },
      ],
    },
  ];
  vi.spyOn(browser.bookmarks, "getTree").mockImplementation(async () => structuredClone(tree));
  await session.beginEditing({ folderViews: {}, layouts: {}, defaultView: "list", initialColumns: 1 });
  const before = session.getEditSession().draft;
  await expect(
    session.performBookmarkCommand({ type: "create", id: "t", input: { parentId: "missing", title: "T" } }),
  ).rejects.toThrow("Bookmark folder no longer exists.");
  await expect(
    session.performBookmarkCommand({ type: "update", id: "missing", input: { title: "T" } }),
  ).rejects.toThrow("Bookmark no longer exists.");
  await expect(session.performBookmarkCommand({ type: "move", id: "f", input: { parentId: "a" } })).rejects.toThrow(
    "Invalid destination.",
  );
  await expect(session.performBookmarkCommand({ type: "move", id: "f", input: { parentId: "f" } })).rejects.toThrow(
    "Invalid destination.",
  );
  expect(session.getEditSession().draft).toBe(before);
  expect(session.getEditSession().canUndo).toBe(false);
  session.cancelEditing();
});

describe("after a save stopped partway", () => {
  const settings: BookmarkSettings = { folderViews: {}, layouts: {}, defaultView: "list", initialColumns: 1 };
  const link = (id: string) => ({ id, parentId: "1", title: id, url: `https://${id}.com` });
  const noSettings = async () => {};
  type Outside = Record<"delete" | "rename" | "create", (id: string, title?: string) => void>;

  /** Saves a new bookmark, then fails at the rename of `a`. `whileSaving` runs just before that rename. */
  async function stopPartway(whileSaving: (outside: Outside) => void = () => {}) {
    const bar: BookmarkTreeNode = { id: "1", title: "Bar", children: [link("a"), link("b")] };
    const titles = () => bar.children!.map((node) => node.title);
    const outside: Outside = {
      delete: (id) => void (bar.children = bar.children!.filter((node) => node.id !== id)),
      rename: (id, title = "") => void (bar.children!.find((node) => node.id === id)!.title = title),
      create: (id) => void bar.children!.push(link(id)),
    };
    vi.spyOn(browser.bookmarks, "getTree").mockImplementation(async () => structuredClone([bar]));
    const create = vi.spyOn(browser.bookmarks, "create").mockImplementation(async (input) => {
      const node = { ...input, id: "real", title: input.title ?? "" };
      bar.children!.push(node);
      return node;
    });
    const update = vi.spyOn(browser.bookmarks, "update").mockImplementation(async (id, input) => {
      const node = bar.children!.find((child) => child.id === id);
      if (!node) throw new Error("Can't find bookmark for id.");
      return Object.assign(node, input);
    });
    await session.beginEditing(settings);
    const input = { parentId: "1", title: "new", url: "https://new.com" };
    await session.performBookmarkCommand({ type: "create", id: "temp", input });
    await session.performBookmarkCommand({ type: "update", id: "a", input: { title: "a renamed" } });
    await session.performBookmarkCommand({ type: "update", id: "temp", input: { title: "new renamed" } });
    update.mockImplementationOnce(async () => {
      whileSaving(outside);
      throw new Error("write failed");
    });
    await expect(session.saveEditing(noSettings)).rejects.toThrow("write failed");
    return { create, outside, titles };
  }

  test("a temporary failure can be retried, and saves nothing twice", async () => {
    const { create, titles } = await stopPartway();
    expect(session.getEditSession()).toMatchObject({ active: true, failed: true, outdated: false });

    await session.saveEditing(noSettings);
    expect(titles()).toEqual(["a renamed", "b", "new renamed"]);
    expect(create).toHaveBeenCalledOnce();
    expect(session.getEditSession()).toMatchObject({ active: false, failed: false });
  });

  test("a temporary failure can be left, which keeps what was saved, and the next session starts clean", async () => {
    const { create, titles } = await stopPartway();
    session.cancelEditing();
    expect(session.getEditSession()).toMatchObject({ active: false, failed: false, draft: null });
    expect(titles()).toEqual(["a", "b", "new"]);

    await session.beginEditing(settings);
    await session.performBookmarkCommand({ type: "update", id: "real", input: { title: "again" } });
    await session.saveEditing(noSettings);
    expect(titles()).toEqual(["a", "b", "again"]);
    expect(create).toHaveBeenCalledOnce();
  });

  test.each([
    ["delete", "a", undefined, ["b", "new"]],
    ["rename", "b", "theirs", ["a", "theirs", "new"]],
    ["create", "theirs", undefined, ["a", "b", "new", "theirs"]],
  ] as const)("an outside %s refuses the retry, stays, and leaves a way out", async (change, id, title, expected) => {
    const { create, outside, titles } = await stopPartway();
    outside[change](id, title);

    await expect(session.saveEditing(noSettings)).rejects.toThrow("outside");
    expect(session.getEditSession()).toMatchObject({ active: true, busy: false, failed: true, outdated: true });
    expect(titles()).toEqual(expected);

    session.cancelEditing();
    expect(session.getEditSession()).toMatchObject({ active: false, failed: false, outdated: false });
    expect(titles()).toEqual(expected);
    expect(create).toHaveBeenCalledOnce();
  });

  test("a failure caused by an outside change is known at once, without a retry", async () => {
    await stopPartway((outside) => outside.delete("a"));
    expect(session.getEditSession()).toMatchObject({ failed: true, outdated: true });
    session.cancelEditing();
  });

  test("an unreadable tree does not lock the session", async () => {
    await stopPartway(() => vi.spyOn(browser.bookmarks, "getTree").mockRejectedValueOnce(new Error("unreadable")));
    expect(session.getEditSession()).toMatchObject({ busy: false, failed: true, outdated: false });
    session.cancelEditing();
    expect(session.getEditSession().active).toBe(false);
  });

  test("bookmarks that were all saved stay when the settings were not and the user leaves", async () => {
    const { titles } = await stopPartway();
    const failSettings = async () => {
      throw new Error("quota");
    };
    await expect(session.saveEditing(failSettings)).rejects.toThrow("quota");
    expect(session.getEditSession()).toMatchObject({ active: true, failed: true, outdated: false });
    session.cancelEditing();
    expect(session.getEditSession().active).toBe(false);
    expect(titles()).toEqual(["a renamed", "b", "new renamed"]);
  });
});
