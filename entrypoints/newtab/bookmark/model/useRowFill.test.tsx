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
  // The page builds its first rows only once.
  vi.resetModules();
  vi.spyOn(HTMLElement.prototype, "getClientRects").mockReturnValue([new DOMRect()] as unknown as DOMRectList);
  HTMLElement.prototype.scrollIntoView = vi.fn<() => void>();
});

async function renderBookmarks() {
  const { Bookmark } = await import("../ui/Bookmark");
  const createPage = (isEditMode: boolean) => (
    <Bookmark
      key={String(isEditMode)}
      bookmarkIconMode="dash"
      settings={defaults}
      folders={folders}
      isEditMode={isEditMode}
      onBookmarksChange={async () => {}}
      rootTitle={null}
      selectedLocationId="1"
      visibleFolders={folders}
    />
  );
  const view = render(createPage(false));
  expect(countRows()).toBeGreaterThan(20);
  expect(countRows()).toBeLessThan(100);
  return { ...view, startEditing: () => view.rerender(createPage(true)) };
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

test("a page that mounts again builds every bookmark, before and after the first page was filled", async () => {
  const first = await renderBookmarks();
  first.startEditing();
  expect(countRows()).toBeLessThan(100);
  act(() => transitions.at(-1)!());
  expect(countRows()).toBe(400);
  first.unmount();

  vi.resetModules();
  const second = await renderBookmarks();
  fireEvent.keyDown(document.body, { key: "End" });
  second.startEditing();
  expect(countRows()).toBe(400);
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
