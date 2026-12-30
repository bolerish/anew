import { act, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { beforeEach, expect, test, vi } from "vitest";
import { useSearch } from "~newtab/search";
import { getMessages } from "~shared/i18n";

import { browser } from "#imports";

import { bookmarkSettingsStorage, defaults } from "../../settings/bookmark/model/settings";
import { cancelEditing, getEditSession, performBookmarkCommand } from "../model/edit-session";
import type { BookmarkTreeNode } from "../model/types";
import { useEditMode } from "../model/useEditMode";
import { useFolders } from "../model/useFolders";
import { BookmarkPage } from "./BookmarkPage";
import { EditToolbar } from "./EditToolbar";

vi.mock("~shared/lib/preferences", () => ({
  useLanguage: () => getMessages("en"),
  usePreferences: () => ({ folderDividers: false, searchEnabled: false }),
}));
vi.mock("~shared/lib/theme", () => ({ useTheme: () => ({ theme: "light" }) }));

let tree: BookmarkTreeNode[];

beforeEach(() => {
  act(() => cancelEditing());
  const link = (id: string, parentId: string, index: number) => ({
    id,
    index,
    parentId,
    title: id,
    url: `https://${id}.example/`,
  });
  const deep = { id: "deep", index: 2, parentId: "work", title: "Deep", children: [link("e", "deep", 0)] };
  const folders = [
    {
      id: "work",
      index: 0,
      parentId: "1",
      title: "Work",
      children: [link("a", "work", 0), link("b", "work", 1), deep],
    },
    { id: "home", index: 1, parentId: "1", title: "Home", children: [link("c", "home", 0), link("d", "home", 1)] },
  ];
  tree = [{ id: "0", title: "", children: [{ id: "1", parentId: "0", title: "Bar", children: folders }] }];

  const event = { addListener: () => {}, removeListener: () => {} };
  Object.assign(browser.bookmarks, { onCreated: event, onRemoved: event, onChanged: event, onMoved: event });
  Object.defineProperty(browser.bookmarks, "onChildrenReordered", { configurable: true, value: event });
  vi.spyOn(browser.bookmarks, "getTree").mockImplementation(async () => structuredClone(tree));
  vi.spyOn(browser.bookmarks, "update").mockImplementation(async (id, input) => {
    const node = folders.flatMap((folder) => folder.children).find((child) => child.id === id)!;
    return Object.assign(node, input);
  });
  HTMLElement.prototype.scrollIntoView = vi.fn<() => void>();
  HTMLElement.prototype.setPointerCapture = vi.fn<() => void>();
  HTMLElement.prototype.releasePointerCapture = vi.fn<() => void>();
  // jsdom has no layout: every row counts as shown.
  vi.spyOn(HTMLElement.prototype, "getClientRects").mockReturnValue([new DOMRect()] as unknown as DOMRectList);
});

function Page() {
  const bookmarks = useFolders();
  const search = useSearch(bookmarks.folders);
  const { session, ...editing } = useEditMode({
    settingsOpen: false,
    enabled: true,
    loadBookmarks: bookmarks.loadBookmarks,
  });
  return (
    <>
      <BookmarkPage bookmarks={bookmarks} search={search} session={session} bookmarkIconMode="dash" />
      <EditToolbar session={session} {...editing} />
      <button data-settings-trigger="">Settings</button>
    </>
  );
}

async function renderPage() {
  render(<Page />);
  await screen.findByRole("link", { name: "d" });
}

/** Presses a key where the focus is, as the browser does. */
function press(key: string) {
  const code = key.length === 1 ? `Key${key.toUpperCase()}` : key;
  return fireEvent.keyDown(document.activeElement ?? document.body, { key, code });
}

async function startEditing() {
  press("e");
  await waitFor(() => expect(getEditSession()).toMatchObject({ active: true, busy: false }));
}

async function finishSaving() {
  await waitFor(() => expect(getEditSession()).toMatchObject({ active: false, busy: false }));
}

function link(name: string) {
  return screen.getByRole("link", { name });
}

function getRows() {
  return [...document.querySelectorAll('[id^="bookmark-"]:not(#bookmark-content)')];
}

function getForms() {
  return document.querySelectorAll("[data-bookmark-draft]");
}

test("the rows and open folders of folders stay on the page when editing starts, is cancelled, and is saved", async () => {
  await renderPage();
  fireEvent.click(screen.getByRole("button", { name: "Deep Expand or collapse folder" }));
  const rows = getRows();
  const nested = link("e");
  expect(rows).toHaveLength(4);

  await startEditing();
  expect(getRows()).toEqual(rows);
  press("Escape");
  expect(getEditSession().active).toBe(false);
  expect(getRows()).toEqual(rows);

  await startEditing();
  await act(() => performBookmarkCommand({ type: "update", id: "a", input: { title: "renamed" } }));
  press("Enter");
  await finishSaving();
  expect(await screen.findByRole("link", { name: "renamed" })).toBeTruthy();
  expect(getRows()).toEqual(rows);
  expect(link("e")).toBe(nested);
});

test("a bookmark opens its form only while editing, and its page before and after", async () => {
  await renderPage();
  // Keeps jsdom from following the link, after the page had its chance to.
  let isFollowed = false;
  const stop = (event: Event) => {
    isFollowed = !event.defaultPrevented;
    event.preventDefault();
  };
  window.addEventListener("click", stop);

  fireEvent.click(link("a"));
  expect(isFollowed).toBe(true);

  await startEditing();
  isFollowed = false;
  fireEvent.click(link("a"), { ctrlKey: true });
  expect(isFollowed).toBe(false);
  expect(screen.getByDisplayValue("a")).toBeTruthy();
  act(() => cancelEditing());

  fireEvent.click(link("a"));
  expect(isFollowed).toBe(true);
  expect(getForms()).toHaveLength(0);
  window.removeEventListener("click", stop);
});

test("after E on a folder's title, Enter saves the edits", async () => {
  await renderPage();
  screen.getByRole("button", { name: "Work", current: false }).focus();
  await startEditing();
  expect(document.activeElement).toBe(document.body);

  press("Enter");
  await finishSaving();
});

test("the keyboard highlight ends with the edits, so Enter does not open the bookmark it was on", async () => {
  await renderPage();
  press("ArrowDown");
  expect(document.activeElement).toBe(link("a"));
  fireEvent.keyDown(document.body, { key: "e", code: "KeyE" });
  await waitFor(() => expect(getEditSession()).toMatchObject({ active: true, busy: false }));

  press("Enter");
  expect(getForms()).toHaveLength(0);
  await finishSaving();
});

test("a form that is open when editing starts or ends closes, and does not take the focus to its row", async () => {
  await renderPage();
  // Outside edit mode the form opens from the bookmark's menu.
  fireEvent.click(screen.getByRole("button", { name: "a Actions" }));
  fireEvent.click(await screen.findByRole("menuitem", { name: "Edit" }));
  fireEvent.change(await screen.findByDisplayValue("a"), { target: { value: "typed" } });
  fireEvent.keyDown(document.body, { key: "e", code: "KeyE" });
  await waitFor(() => expect(getEditSession()).toMatchObject({ active: true, busy: false }));
  expect(getForms()).toHaveLength(0);

  fireEvent.click(link("b"));
  fireEvent.change(screen.getByDisplayValue("b"), { target: { value: "typed" } });
  act(() => cancelEditing());
  expect(getForms()).toHaveLength(0);
  await act(() => new Promise<void>((resolve) => requestAnimationFrame(() => resolve())));
  expect(document.activeElement).toBe(document.body);
  expect(link("a")).toBeTruthy();
  expect(link("b")).toBeTruthy();
});

test.each(["Add bookmark", "Add folder"])("the form of %s closes when the edits are cancelled", async (name) => {
  await renderPage();
  await startEditing();
  fireEvent.click(screen.getAllByRole("button", { name })[0]);
  const input = getForms()[0].querySelector("input")!;
  fireEvent.change(input, { target: { value: "typed" } });

  act(() => cancelEditing());
  expect(getForms()).toHaveLength(0);
  fireEvent.click(screen.getAllByRole("button", { name })[0]);
  expect(getForms()[0].querySelector("input")!.value).toBe("");
});

test.each(["Resize folder height", "Resize column width"])(
  "%s: a drag that is going on when the edits are cancelled saves nothing",
  async (name) => {
    await bookmarkSettingsStorage.setValue({ ...defaults, initialColumns: 2 });
    await renderPage();
    await screen.findByLabelText("Resize column width");
    const setSettings = vi.spyOn(bookmarkSettingsStorage, "setValue");
    await startEditing();
    const handle = screen.getAllByLabelText(name)[0];
    fireEvent.pointerDown(handle, { clientX: 0, clientY: 0 });
    fireEvent.pointerMove(handle, { clientX: 1, clientY: 90 });

    act(() => cancelEditing());
    fireEvent.pointerMove(handle, { clientX: 1, clientY: 120 });
    fireEvent.pointerUp(handle);
    await act(async () => {});
    expect(setSettings).not.toHaveBeenCalled();
  },
);

/** Saves a rename of `a`, and stops at `b`, which was deleted elsewhere in the meantime. */
async function saveWithDeletedBookmark() {
  vi.spyOn(console, "error").mockImplementation(() => {});
  await renderPage();
  await startEditing();
  await act(() => performBookmarkCommand({ type: "update", id: "a", input: { title: "renamed" } }));
  await act(() => performBookmarkCommand({ type: "update", id: "b", input: { title: "gone" } }));
  const work = tree[0].children![0].children![0];
  vi.mocked(browser.bookmarks.update).mockImplementation(async (id, input) => {
    if (id === "b") {
      work.children = work.children!.filter((node) => node.id !== "b");
      throw new Error("Can't find bookmark for id.");
    }
    return Object.assign(
      work.children!.find((node) => node.id === id)!,
      input,
    );
  });
  press("Enter");
  expect(await screen.findByText(getMessages("en").bookmark.saveOutdated)).toBeTruthy();
}

/** Clicks a toolbar button with the focus on it, as the keyboard does. */
function clickFocused(name: string) {
  const button = screen.getByRole("button", { name });
  button.focus();
  fireEvent.click(button);
}

test.each([
  { way: "Escape", leave: () => press("Escape"), focused: "body" },
  { way: "Cancel", leave: () => clickFocused("Cancel"), focused: "[data-settings-trigger]" },
])("$way leaves a save that a deleted bookmark stopped, and the page follows the browser", async (exit) => {
  await saveWithDeletedBookmark();
  // Saving again cannot work, and says so again.
  press("Enter");
  expect(await screen.findByText(getMessages("en").bookmark.saveOutdated)).toBeTruthy();

  exit.leave();
  expect(getEditSession()).toMatchObject({ active: false, failed: false });
  expect(document.activeElement).toBe(document.querySelector(exit.focused));
  await waitFor(() => expect(screen.queryByRole("link", { name: "gone" })).toBeNull());
  expect(link("renamed")).toBeTruthy();
  expect(screen.queryByRole("link", { name: "b" })).toBeNull();
  expect(screen.queryByText(getMessages("en").bookmark.saveOutdated)).toBeNull();
});
