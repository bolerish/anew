import { act, renderHook, waitFor } from "@testing-library/react";
import { expect, test, vi } from "vitest";

import { browser } from "#imports";
import { setTabHidden } from "~/tests/visibility";

import type { BookmarkTreeNode } from "./types";
import { loadInitialBookmarkTree, useTree } from "./useTree";

function titles(nodes: readonly BookmarkTreeNode[]): string[] {
  return nodes.flatMap((node) => [node.title, ...titles(node.children ?? [])]);
}

function createEvent() {
  const listeners = new Set<() => void>();
  return {
    addListener: vi.fn<(listener: () => void) => void>((listener) => void listeners.add(listener)),
    removeListener: vi.fn<(listener: () => void) => void>((listener) => void listeners.delete(listener)),
    fire: () => listeners.forEach((listener) => listener()),
  };
}

/** A browser whose bookmarks are `tree`, with the change events a page can listen to. */
function stubBookmarks(reorder: ReturnType<typeof createEvent> | undefined) {
  const events = {
    onCreated: createEvent(),
    onRemoved: createEvent(),
    onChanged: createEvent(),
    onMoved: createEvent(),
  };
  const tree: BookmarkTreeNode[] = [{ id: "0", title: "", children: [{ id: "1", title: "Bar", children: [] }] }];
  vi.spyOn(browser.bookmarks, "getTree").mockImplementation(async () => structuredClone(tree));
  Object.assign(browser.bookmarks, events);
  Object.defineProperty(browser.bookmarks, "onChildrenReordered", { configurable: true, value: reorder });
  return { events, tree };
}

test("the tree still follows bookmark changes in a browser without the reorder event", async () => {
  // Firefox has no `bookmarks.onChildrenReordered`; it reports a reorder through `onMoved`.
  const { events, tree } = stubBookmarks(undefined);
  const { result, unmount } = renderHook(() => useTree());
  await waitFor(() => expect(titles(result.current.bookmarkTree)).toContain("Bar"));

  tree[0].children![0].children!.push({ id: "2", title: "Hello", url: "https://hello.example.com/" });
  act(() => events.onMoved.fire());

  await waitFor(() => expect(titles(result.current.bookmarkTree)).toContain("Hello"));
  expect(() => unmount()).not.toThrow();
});

test("the tree listens for reorders where the browser reports them, and stops on unmount", () => {
  const reorder = createEvent();
  stubBookmarks(reorder);
  const { unmount } = renderHook(() => useTree());

  expect(reorder.addListener).toHaveBeenCalledTimes(1);
  expect(reorder.removeListener).not.toHaveBeenCalled();
  unmount();
  expect(reorder.removeListener).toHaveBeenCalledWith(reorder.addListener.mock.calls[0][0]);
});

test("a hidden tab reads the bookmarks once, when it is shown, however often they changed", async () => {
  const { events, tree } = stubBookmarks(undefined);
  await loadInitialBookmarkTree();
  const { result } = renderHook(() => useTree());
  await act(async () => {});
  setTabHidden(true);
  vi.mocked(browser.bookmarks.getTree).mockClear();
  for (const title of ["First", "Second", "Third"]) {
    tree[0].children![0].children!.push({ id: title, title, url: "https://hello.example.com/" });
    act(() => events.onCreated.fire());
  }
  expect(browser.bookmarks.getTree).not.toHaveBeenCalled();

  setTabHidden(false);
  await waitFor(() => expect(titles(result.current.bookmarkTree)).toContain("Third"));
  expect(browser.bookmarks.getTree).toHaveBeenCalledOnce();
});

test("a component that mounts after a change shows the changed bookmarks", async () => {
  // As the RSS page does when a tab is shown again after the view and the bookmarks changed elsewhere.
  const { events, tree } = stubBookmarks(undefined);
  await loadInitialBookmarkTree();
  renderHook(() => useTree());
  setTabHidden(true);
  tree[0].children![0].children!.push({ id: "2", title: "Hello", url: "https://hello.example.com/" });
  act(() => events.onCreated.fire());
  setTabHidden(false);

  const { result } = renderHook(() => useTree());
  await waitFor(() => expect(titles(result.current.bookmarkTree)).toContain("Hello"));
});

test("a page that starts while bookmarks change shows the changed bookmarks", async () => {
  // As a tab does that is opened while another tab saves many edits: it reads the bookmarks, then waits for the save.
  const { events, tree } = stubBookmarks(undefined);
  await loadInitialBookmarkTree();
  tree[0].children![0].children!.push({ id: "2", title: "Hello", url: "https://hello.example.com/" });
  events.onCreated.fire();

  const { result } = renderHook(() => useTree());
  await waitFor(() => expect(titles(result.current.bookmarkTree)).toContain("Hello"));
});

test("a page that starts while nothing changes reads the bookmarks once", async () => {
  stubBookmarks(undefined);
  await loadInitialBookmarkTree();
  renderHook(() => useTree());
  await act(async () => {});
  expect(browser.bookmarks.getTree).toHaveBeenCalledOnce();
});

/** A page that shows its first bookmarks, whose next reads end only when the test ends them. */
async function renderWithHeldReads() {
  const { events, tree } = stubBookmarks(undefined);
  await loadInitialBookmarkTree();
  const { result, unmount } = renderHook(() => useTree());
  const reads: { end: () => Promise<void>; fail: () => Promise<void> }[] = [];
  vi.mocked(browser.bookmarks.getTree).mockImplementation(() => {
    const read = Promise.withResolvers<BookmarkTreeNode[]>();
    const answer = structuredClone(tree);
    reads.push({
      end: () => act(async () => read.resolve(answer)),
      fail: () => act(async () => read.reject(new Error("No answer"))),
    });
    return read.promise;
  });
  function add(title: string) {
    tree[0].children![0].children!.push({ id: title, title, url: "https://hello.example.com/" });
    act(() => events.onCreated.fire());
  }
  return { add, reads, result, unmount };
}

test("many changes at once cost two reads, and the last change is shown", async () => {
  const { add, reads, result } = await renderWithHeldReads();
  for (let index = 1; index <= 50; index++) add(`New ${index}`);
  expect(reads).toHaveLength(1);

  await reads[0].end();
  expect(titles(result.current.bookmarkTree)).toContain("New 1");
  expect(reads).toHaveLength(2);

  await reads[1].end();
  expect(titles(result.current.bookmarkTree)).toContain("New 50");
  expect(reads).toHaveLength(2);
});

test("a read that fails does not stop the next one", async () => {
  const logError = vi.spyOn(console, "error").mockImplementation(() => {});
  const { add, reads, result } = await renderWithHeldReads();
  add("First");
  add("Second");
  expect(reads).toHaveLength(1);

  await reads[0].fail();
  expect(logError).toHaveBeenCalledOnce();
  await reads[1].end();
  expect(titles(result.current.bookmarkTree)).toContain("Second");
});

test("a page that is gone does not read again for changes made during its last read", async () => {
  const { add, reads, unmount } = await renderWithHeldReads();
  add("First");
  add("Second");
  unmount();
  await reads[0].end();
  expect(reads).toHaveLength(1);
});

test("a tab hidden during a read shows the later changes when it is shown again", async () => {
  const { add, reads, result } = await renderWithHeldReads();
  add("First");
  add("Second");
  setTabHidden(true);
  await reads[0].end();
  expect(reads).toHaveLength(1);

  setTabHidden(false);
  await reads[1].end();
  expect(titles(result.current.bookmarkTree)).toContain("Second");
});
