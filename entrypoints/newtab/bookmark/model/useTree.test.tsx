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
