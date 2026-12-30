import { act, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { StrictMode } from "react";
import { beforeEach, expect, test, vi } from "vitest";
import { getMessages } from "~shared/i18n";

import { browser } from "#imports";

import type { BookmarkSettings } from "../../settings/bookmark/model/schema";
import { defaults } from "../../settings/bookmark/model/settings";
import { deriveBookmarkItemView } from "../lib/item-view";
import { beginEditing, cancelEditing, performBookmarkCommand, undoEditing } from "../model/edit-session";
import type { BookmarkTreeNode } from "../model/types";
import { useFolders } from "../model/useFolders";
import { Bookmark } from "./Bookmark";

vi.mock("~shared/lib/preferences", () => ({
  useLanguage: () => getMessages("en"),
  usePreferences: () => ({ folderDividers: false }),
}));
vi.mock("~shared/lib/theme", () => ({ useTheme: () => ({ theme: "light" }) }));
// Each row derives its view once in each render, so the calls count the renders of rows.
vi.mock("../lib/item-view", async (importOriginal) => {
  const original = await importOriginal<typeof import("../lib/item-view")>();
  return {
    ...original,
    deriveBookmarkItemView: vi.fn<typeof original.deriveBookmarkItemView>(original.deriveBookmarkItemView),
  };
});

const ITEM_IDS = ["a", "b", "c", "d"];
let tree: BookmarkTreeNode[];
let reload: () => void;

beforeEach(() => {
  const link = (id: string, parentId: string, index: number) => ({
    id,
    index,
    parentId,
    title: id,
    url: `https://${id}.example/`,
  });
  const folders = [
    { id: "work", index: 0, parentId: "1", title: "Work", children: [link("a", "work", 0), link("b", "work", 1)] },
    { id: "home", index: 1, parentId: "1", title: "Home", children: [link("c", "home", 0), link("d", "home", 1)] },
  ];
  tree = [{ id: "0", title: "", children: [{ id: "1", parentId: "0", title: "Bar", children: folders }] }];

  const listeners = new Set<() => void>();
  const event = {
    addListener: (listener: () => void) => void listeners.add(listener),
    removeListener: (listener: () => void) => void listeners.delete(listener),
  };
  vi.spyOn(browser.bookmarks, "getTree").mockImplementation(async () => structuredClone(tree));
  Object.assign(browser.bookmarks, { onCreated: event, onRemoved: event, onChanged: event, onMoved: event });
  Object.defineProperty(browser.bookmarks, "onChildrenReordered", { configurable: true, value: event });
  reload = () => listeners.forEach((listener) => listener());

  HTMLElement.prototype.scrollIntoView = vi.fn<() => void>();
  // jsdom has no layout: every row counts as shown.
  vi.spyOn(HTMLElement.prototype, "getClientRects").mockReturnValue([new DOMRect()] as unknown as DOMRectList);
});

function Page({ isEditMode = false, settings = defaults }: PageProps) {
  const { folders, loadBookmarks, selectedLocationId } = useFolders();
  return (
    <Bookmark
      bookmarkIconMode="original"
      settings={settings}
      folders={folders}
      visibleFolders={folders}
      isEditMode={isEditMode}
      onBookmarksChange={loadBookmarks}
      rootTitle="Bar"
      selectedLocationId={selectedLocationId}
    />
  );
}

type PageProps = { isEditMode?: boolean; settings?: BookmarkSettings };

async function renderPage(props: PageProps = {}) {
  const view = render(<Page {...props} />);
  await screen.findByRole("link", { name: "d" });
  vi.mocked(deriveBookmarkItemView).mockClear();
  return view;
}

function takeRenderedRows() {
  const ids = vi.mocked(deriveBookmarkItemView).mock.calls.map(([item]) => item.id);
  vi.mocked(deriveBookmarkItemView).mockClear();
  return [...new Set(ids)];
}

function link(name: string) {
  return screen.getByRole("link", { name });
}

function getRowOrder() {
  return [...document.querySelectorAll('[id^="bookmark-"] a[href]')].map((element) => element.textContent);
}

test("a letter typed in the edit form renders no row again", async () => {
  await renderPage({ isEditMode: true });
  fireEvent.click(link("b"));
  expect(takeRenderedRows()).toEqual(["b"]);

  const title = screen.getByDisplayValue("b");
  expect(document.activeElement).toBe(title);
  fireEvent.change(title, { target: { value: "bx" } });

  expect(screen.getByDisplayValue("bx")).toBe(title);
  expect(takeRenderedRows()).toEqual([]);
});

test("an arrow key renders only the row the highlight leaves and the row it enters", async () => {
  await renderPage();
  // The highlight is only a style of the row.
  const getRowClass = (id: string) =>
    [...document.querySelectorAll(`#bookmark-${id} *`)].map((element) => element.getAttribute("class")).join();
  const plainClass = getRowClass("d");
  const getHighlighted = () => ITEM_IDS.filter((id) => getRowClass(id) !== plainClass);

  fireEvent.keyDown(document.body, { key: "ArrowDown" });
  expect(takeRenderedRows()).toEqual(["a"]);
  expect(getHighlighted()).toEqual(["a"]);

  fireEvent.keyDown(document.activeElement!, { key: "ArrowDown" });
  expect(takeRenderedRows()).toEqual(["a", "b"]);
  expect(getHighlighted()).toEqual(["b"]);
  expect(document.activeElement).toBe(link("b"));

  fireEvent.keyDown(document.activeElement!, { key: "ArrowDown" });
  fireEvent.keyDown(document.activeElement!, { key: "ArrowUp" });
  expect(getHighlighted()).toEqual(["b"]);
  fireEvent.keyDown(document.activeElement!, { key: "Escape" });
  expect(getHighlighted()).toEqual([]);
});

test("a bookmark renamed elsewhere renders only its own row again", async () => {
  await renderPage();
  tree[0].children![0].children![0].children![1].title = "renamed";
  act(() => reload());

  await screen.findByRole("link", { name: "renamed" });
  expect(takeRenderedRows()).toEqual(["b"]);
});

test("changes from elsewhere reach the rows while a form is open, and what was typed stays", async () => {
  await renderPage({ isEditMode: true });
  fireEvent.click(link("b"));
  fireEvent.change(screen.getByDisplayValue("b"), { target: { value: "typed" } });

  const [work, home] = tree[0].children![0].children!;
  home.children = [
    { ...home.children![1], index: 0 },
    { ...home.children![0], index: 1, url: "https://moved.example/" },
  ];
  work.children![0].title = "first";
  act(() => reload());

  await screen.findByRole("link", { name: "first" });
  expect(getRowOrder()).toEqual(["first", "d", "c"]);
  expect(link("c").getAttribute("href")).toBe("https://moved.example/");
  expect(screen.getByDisplayValue("typed")).toBeTruthy();

  work.children = [work.children![0]];
  act(() => reload());
  await waitFor(() => expect(screen.queryByDisplayValue("typed")).toBeNull());
  expect(getRowOrder()).toEqual(["first", "d", "c"]);
});

test("the form and the move keys of a row use the bookmark as it is after a change from elsewhere", async () => {
  const move = vi.spyOn(browser.bookmarks, "move").mockResolvedValue({} as never);
  await renderPage({ isEditMode: true });

  // A new bookmark comes first and pushes the others down, and "a" gets a new name.
  const work = tree[0].children![0].children![0];
  const [a, b] = work.children!;
  const added = { id: "new", index: 0, parentId: "work", title: "new", url: "https://new.example/" };
  work.children = [added, { ...a, index: 1, title: "renamed" }, { ...b, index: 2 }];
  act(() => reload());
  await screen.findByRole("link", { name: "new" });

  const handle = document.querySelector("#bookmark-a [data-bookmark-drag]")!;
  fireEvent.keyDown(handle, { key: "ArrowDown", altKey: true });
  await waitFor(() => expect(move).toHaveBeenCalledWith("a", { index: 3, parentId: "work" }));

  fireEvent.click(link("renamed"));
  expect(screen.getByDisplayValue("renamed")).toBeTruthy();
});

test("a bookmark moved to another folder while it is edited keeps its form and what was typed", async () => {
  await renderPage({ isEditMode: true });
  fireEvent.click(link("b"));
  fireEvent.change(screen.getByDisplayValue("b"), { target: { value: "typed" } });

  const [work, home] = tree[0].children![0].children!;
  home.children!.push({ ...work.children!.pop()!, index: 2, parentId: "home" });
  act(() => reload());

  await waitFor(() => expect(document.querySelector("#folder-home #bookmark-b")).toBeTruthy());
  expect(document.querySelectorAll("#bookmark-b")).toHaveLength(1);
  expect(screen.getByDisplayValue("typed")).toBeTruthy();
});

test("a rename and a move in the edit session show at once, and undo brings the old rows back", async () => {
  await renderPage();
  await act(() => beginEditing(defaults));
  await act(() => performBookmarkCommand({ type: "update", id: "a", input: { title: "draft" } }));
  await act(() => performBookmarkCommand({ type: "move", id: "d", input: { parentId: "work", index: 0 } }));
  expect(getRowOrder()).toEqual(["d", "draft", "b", "c"]);

  act(() => undoEditing());
  expect(getRowOrder()).toEqual(["draft", "b", "c", "d"]);
  act(() => undoEditing());
  expect(getRowOrder()).toEqual(["a", "b", "c", "d"]);
  act(() => cancelEditing());
});

test("a bookmark renamed elsewhere is renamed inside an open folder of a folder", async () => {
  const nested = { id: "e", index: 0, parentId: "deep", title: "e", url: "https://e.example/" };
  const work = tree[0].children![0].children![0];
  work.children!.push({ id: "deep", index: 2, parentId: "work", title: "Deep", children: [nested] });
  await renderPage();
  fireEvent.click(screen.getByRole("button", { name: "Deep Expand or collapse folder" }));
  expect(link("e")).toBeTruthy();

  nested.title = "renamed";
  act(() => reload());
  await screen.findByRole("link", { name: "renamed" });
  expect(screen.queryByRole("link", { name: "e" })).toBeNull();
});

test("starting and leaving edit mode renders no row again, with an equal copy of the settings", async () => {
  const view = await renderPage();
  view.rerender(<Page isEditMode settings={structuredClone(defaults)} />);
  expect(takeRenderedRows()).toEqual([]);
  view.rerender(<Page />);
  expect(takeRenderedRows()).toEqual([]);
});

test("a changed folder display reaches the rows of that folder", async () => {
  const view = await renderPage();
  const folderDisplays = { work: { icon: "original", showTitle: true, showUrl: true } } as const;
  view.rerender(<Page settings={{ ...defaults, folderDisplays }} />);

  expect(link("a").textContent).toContain("a.example");
  expect(link("c").textContent).not.toContain("c.example");
});

test("in strict mode the form opens, takes text, and gives the focus back to its row", async () => {
  render(
    <StrictMode>
      <Page isEditMode />
    </StrictMode>,
  );
  fireEvent.click(await screen.findByRole("link", { name: "c" }));
  fireEvent.change(screen.getByDisplayValue("c"), { target: { value: "cx" } });
  fireEvent.keyDown(screen.getByDisplayValue("cx"), { key: "Escape" });

  expect(screen.queryByDisplayValue("cx")).toBeNull();
  await waitFor(() => expect(document.activeElement).toBe(link("c")));
});
