import { act, fireEvent, render } from "@testing-library/react";
import type * as React from "react";
import { beforeEach, expect, test, vi } from "vitest";
import { getMessages } from "~shared/i18n";

import { defaults } from "../../settings/bookmark/model/settings";
import type { BookmarkFolder } from "./types";

// Holds the transition that builds the rest of the rows, so a test can act before it.
const transitions = vi.hoisted((): (() => void)[] => []);
vi.mock("react", async (importOriginal) => ({
  ...(await importOriginal<typeof React>()),
  startTransition: (update: () => void) => void transitions.push(update),
}));
vi.mock("~shared/lib/preferences", () => ({
  useLanguage: () => getMessages("en"),
  usePreferences: () => ({ folderDividers: false }),
}));
vi.mock("~shared/lib/theme", () => ({ useTheme: () => ({ theme: "light" }) }));

const folders = ["work", "home"].map((id): BookmarkFolder => {
  const items = Array.from({ length: 200 }, (_, index) => ({
    id: `${id}-${index}`,
    parentId: id,
    title: `${id} ${index}`,
    url: `https://example.com/${id}/${index}`,
    bookmarkIndex: index,
  }));
  return { id, parentId: "1", title: id, displayTitle: id, items, subfolders: [] };
});

beforeEach(() => {
  transitions.length = 0;
  vi.resetModules();
  vi.spyOn(HTMLElement.prototype, "getClientRects").mockReturnValue([new DOMRect()] as unknown as DOMRectList);
  HTMLElement.prototype.scrollIntoView = vi.fn<() => void>();
});

async function renderBookmarks() {
  const { Bookmark } = await import("../ui/Bookmark");
  const createPage = (key: string, sourceId = "1") => (
    <Bookmark
      key={key}
      bookmarkIconMode="dash"
      settings={defaults}
      folders={folders}
      isEditMode={false}
      onBookmarksChange={async () => {}}
      rootTitle={null}
      selectedLocationId={sourceId}
      visibleFolders={folders}
    />
  );
  const view = render(createPage("first"));
  expect(countRows()).toBeGreaterThan(20);
  expect(countRows()).toBeLessThan(100);
  return {
    ...view,
    mountAgain: () => view.rerender(createPage("second")),
    selectSource: (id: string) => view.rerender(createPage("first", id)),
  };
}

function countRows() {
  return document.querySelectorAll('[id^="bookmark-"] a[href]').length;
}

test("the page shows the bookmarks at its top first, then every other one", async () => {
  await renderBookmarks();

  act(() => {
    for (const update of transitions) update();
  });
  expect(countRows()).toBe(400);
});

test("an arrow reaches the last bookmark before the page has built it", async () => {
  await renderBookmarks();

  fireEvent.keyDown(document.body, { key: "ArrowUp" });
  expect(document.activeElement?.closest('[id^="bookmark-"]')?.id).toBe("bookmark-home-199");
  expect(countRows()).toBe(400);
});

test("the contents reach a folder before the page has built it", async () => {
  const view = await renderBookmarks();
  expect(document.getElementById("folder-home")).toBeNull();

  fireEvent.click(view.getByRole("navigation").querySelector('[aria-label="home"]')!);
  expect(document.activeElement?.id).toBe("folder-home");
});

test("find in page builds every bookmark, even from a text field", async () => {
  await renderBookmarks();
  const input = document.body.appendChild(document.createElement("input"));

  fireEvent.keyDown(input, { key: "a", code: "KeyA" });
  fireEvent.keyDown(input, { key: "End", code: "End" });
  expect(countRows()).toBeLessThan(100);
  fireEvent.keyDown(input, { key: "f", code: "KeyF", metaKey: true });
  expect(countRows()).toBe(400);
  input.remove();
});

test("a press on a drag handle builds every bookmark, so it can be dropped anywhere", async () => {
  await renderBookmarks();

  fireEvent.pointerDown(document.querySelector("[id^='bookmark-'] a[href]")!);
  expect(countRows()).toBeLessThan(100);
  fireEvent.pointerDown(document.querySelector("[id^='bookmark-'] [data-bookmark-drag]")!);
  expect(countRows()).toBe(400);
});

test("a page that mounts again, as after RSS, shows the bookmarks at its top first", async () => {
  const view = await renderBookmarks();
  fireEvent.keyDown(document.body, { key: "End" });
  expect(countRows()).toBe(400);

  view.mountAgain();
  expect(countRows()).toBeLessThan(100);
  act(() => transitions.at(-1)!());
  expect(countRows()).toBe(400);
});

test("another source shows the bookmarks at its top first, and a key reaches the rest", async () => {
  const view = await renderBookmarks();
  fireEvent.keyDown(document.body, { key: "End" });

  view.selectSource("2");
  expect(countRows()).toBeLessThan(100);
  fireEvent.keyDown(document.body, { key: "End" });
  expect(countRows()).toBe(400);
});

test("another source builds the rows down to the scroll position, which the page keeps", async () => {
  const view = await renderBookmarks();
  document.querySelector("[data-bookmark-scroll]")!.scrollTop = 3600;

  view.selectSource("2");
  expect(countRows()).toBeGreaterThan(100);
  expect(countRows()).toBeLessThan(400);
});

test("another source builds every row at once when a bookmark is highlighted, so the page does not jump to it", async () => {
  const view = await renderBookmarks();
  fireEvent.keyDown(document.body, { key: "ArrowUp" });

  view.selectSource("2");
  expect(countRows()).toBe(400);
});

test("a folder that was collapsed after the page opened leaves no gap in another source", async () => {
  const view = await renderBookmarks();
  const { loadInitialCollapsedFolders, setFolderExpanded } = await import("./expansion");
  await loadInitialCollapsedFolders();
  await act(() => setFolderExpanded("work", false));

  view.selectSource("2");
  expect(document.querySelectorAll('[id^="bookmark-home-"]').length).toBeGreaterThan(20);
});

test("code looks up a row only through findRow, which builds the row first", () => {
  const sources = import.meta.glob<string>("../../**/*.{ts,tsx}", { eager: true, query: "?raw", import: "default" });
  const lookup = /getElementById\((?!"root")|querySelector(All)?(<[^>]*>)?\([^)]*(#|id\^?=["'])(bookmark|folder)-/;
  const files = Object.entries(sources)
    .filter(([path, source]) => !path.includes(".test.") && lookup.test(source))
    .map(([path]) => path.split("/").at(-1));

  // A folder is dropped by its handle, and a press on a handle has already built every row.
  expect(files.toSorted()).toEqual(["useColumnDrop.ts", "useRowFill.ts"]);
});
