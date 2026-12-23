import { fireEvent, render, waitFor } from "@testing-library/react";
import { afterEach, expect, test, vi } from "vitest";
import { getMessages } from "~shared/i18n";

import type { FolderDisplay } from "../../settings/bookmark/model/schema";
import { setFolderDisplay, setFolderView } from "../../settings/bookmark/model/settings";
import { moveItem } from "../api/move";
import { deleteFolder, deleteItem, updateItem, updateTitle } from "../api/update";
import { BookmarkProvider } from "../model/Provider";
import type { BookmarkFolder, BookmarkIconDisplayMode } from "../model/types";
import { Folder } from "./Folder";

vi.mock("~shared/lib/preferences", () => ({
  useLanguage: () => getMessages("en"),
  usePreferences: () => ({ folderDividers: false }),
}));
vi.mock("~shared/lib/theme", () => ({ useTheme: () => ({ theme: "light" }) }));
vi.mock("../../settings/bookmark/model/settings", async (importOriginal) => ({
  ...(await importOriginal<typeof import("../../settings/bookmark/model/settings")>()),
  setFolderDisplay: vi.fn<() => Promise<void>>(async () => {}),
  setFolderView: vi.fn<() => Promise<void>>(async () => {}),
}));
vi.mock("../api/update", () => ({
  deleteFolder: vi.fn<() => Promise<void>>(async () => {}),
  deleteItem: vi.fn<() => Promise<void>>(async () => {}),
  updateItem: vi.fn<() => Promise<void>>(async () => {}),
  updateTitle: vi.fn<() => Promise<void>>(async () => {}),
}));
vi.mock("../api/move", () => ({
  moveFolder: vi.fn<() => Promise<void>>(async () => {}),
  moveItem: vi.fn<() => Promise<void>>(async () => {}),
}));

const folder: BookmarkFolder = {
  id: "work",
  parentId: "1",
  title: "Work",
  displayTitle: "Work",
  items: [
    { id: "wiki", parentId: "work", title: "Wiki", url: "https://wiki.example/home", bookmarkIndex: 0 },
    { id: "docs", parentId: "work", title: "Docs", url: "https://docs.example/", bookmarkIndex: 1 },
  ],
  subfolders: [],
};

type Setup = {
  bookmarkIconMode?: BookmarkIconDisplayMode;
  display?: FolderDisplay;
  folderView?: "list" | "icons";
  defaultView?: "list" | "icons";
  isEditMode?: boolean;
  target?: BookmarkFolder;
  onBookmarksChange?: () => Promise<void>;
};

function renderFolder({
  bookmarkIconMode = "original",
  display,
  folderView,
  defaultView = "list",
  isEditMode = false,
  target = folder,
  onBookmarksChange = async () => {},
}: Setup = {}) {
  return render(
    <BookmarkProvider
      bookmarkIconMode={bookmarkIconMode}
      folderDisplays={display ? { work: display } : undefined}
      folderViews={folderView ? { work: folderView } : {}}
      defaultView={defaultView}
      folders={[target]}
      isSearchActive={false}
      isEditMode={isEditMode}
      onBookmarksChange={onBookmarksChange}
      visibleFolders={[target]}
    >
      <Folder folder={target} parentId="1" onMove={() => {}} />
    </BookmarkProvider>,
  );
}

afterEach(() => {
  vi.unstubAllEnvs();
});

async function openMenu(view: ReturnType<typeof renderFolder>) {
  fireEvent.click(view.getByRole("button", { name: "Folder options" }));
  await view.findByRole("menu");
}

function isChecked(view: ReturnType<typeof renderFolder>, role: string, name: string) {
  return view.getByRole(role, { name }).getAttribute("aria-checked") === "true";
}

test("a folder with no display of its own shows the page's icons, its view, and each title", async () => {
  const view = renderFolder({ bookmarkIconMode: "dash", defaultView: "list" });

  expect(view.getByText("Wiki")).toBeTruthy();
  expect(view.queryByText(/wiki\.example/)).toBeNull();
  await openMenu(view);
  expect(isChecked(view, "menuitemradio", "List")).toBe(true);
  expect(isChecked(view, "menuitemradio", "Dash")).toBe(true);
  expect(view.getByRole("menuitemradio", { name: "Grid" }).getAttribute("aria-disabled")).toBe("true");
  expect(isChecked(view, "menuitemcheckbox", "Show URL")).toBe(false);
});

test("a folder with no display of its own follows the default grid view and shows the titles", async () => {
  const view = renderFolder({ bookmarkIconMode: "original", defaultView: "icons" });

  expect(view.getByText("Wiki")).toBeTruthy();
  expect(view.getByRole("button", { name: "Add bookmark" })).toBeTruthy();
  expect(view.queryByText("Add bookmark")).toBeNull();
  await openMenu(view);
  expect(isChecked(view, "menuitemradio", "Grid")).toBe(true);
  expect(isChecked(view, "menuitemcheckbox", "Show title")).toBe(true);
});

test("the folder's own view beats the default view", async () => {
  const view = renderFolder({ defaultView: "icons", folderView: "list" });

  expect(view.getByText("Add bookmark")).toBeTruthy();
  await openMenu(view);
  expect(isChecked(view, "menuitemradio", "List")).toBe(true);
});

test("a grid folder with titles off hides the titles of its bookmarks", async () => {
  const view = renderFolder({ display: { icon: "original", showTitle: false }, folderView: "icons" });

  expect(view.queryByText("Wiki")).toBeNull();
  expect(view.getByRole("link", { name: "Wiki" })).toBeTruthy();
  expect(view.queryByText("Add bookmark")).toBeNull();
  await openMenu(view);
  expect(isChecked(view, "menuitemcheckbox", "Show title")).toBe(false);
});

test("a folder with marker icons is a list even when its view is the grid", async () => {
  const view = renderFolder({ display: { icon: "dot", showTitle: true, showUrl: true }, folderView: "icons" });

  expect(view.getByText("· wiki.example")).toBeTruthy();
  await openMenu(view);
  expect(isChecked(view, "menuitemradio", "List")).toBe(true);
  expect(isChecked(view, "menuitemradio", "Dot")).toBe(true);
  expect(isChecked(view, "menuitemcheckbox", "Show URL")).toBe(true);
});

test("the folder's own icons beat the page's icons", async () => {
  const view = renderFolder({ bookmarkIconMode: "dot", display: { icon: "original", showTitle: true } });

  await openMenu(view);
  expect(isChecked(view, "menuitemradio", "Favicon")).toBe(true);
  expect(view.getByRole("menuitemradio", { name: "Grid" }).getAttribute("aria-disabled")).not.toBe("true");
});

test("site icons load each bookmark's icon from the browser", () => {
  const view = renderFolder({ bookmarkIconMode: "original" });

  const sources = [...view.container.querySelectorAll("img")].map((image) => image.getAttribute("src"));
  expect(sources).toHaveLength(2);
  expect(sources[0]).toContain(`/_favicon/?pageUrl=${encodeURIComponent("https://wiki.example/home")}`);
});

test("a browser without site icons shows each bookmark's first letter and keeps the folder's icons", async () => {
  // A Firefox build compiles CHROME to false; here the variable is a string, so unset it instead.
  vi.stubEnv("CHROME", undefined);
  const view = renderFolder({ display: { icon: "original", showTitle: true }, folderView: "icons" });

  expect(view.container.querySelector("img")).toBeNull();
  expect(view.getByText("W")).toBeTruthy();
  expect(view.getByText("D")).toBeTruthy();
  await openMenu(view);
  expect(isChecked(view, "menuitemradio", "First letter")).toBe(true);
  expect(view.queryByRole("menuitemradio", { name: "Favicon" })).toBeNull();
  expect(isChecked(view, "menuitemradio", "Grid")).toBe(true);
  expect(setFolderDisplay).not.toHaveBeenCalled();
});

test("a list folder shows the domain of each bookmark only when its URLs are on", () => {
  const view = renderFolder({ display: { icon: "original", showTitle: true } });

  expect(view.queryByText(/wiki\.example/)).toBeNull();
});

test("changing the icons of a folder with no display of its own saves the page's display with the new icons", async () => {
  const view = renderFolder({ bookmarkIconMode: "dash" });

  await openMenu(view);
  fireEvent.click(view.getByRole("menuitemradio", { name: "Dot" }));
  await waitFor(() => expect(setFolderDisplay).toHaveBeenCalledWith("work", { icon: "dot", showTitle: true }));
  expect(setFolderView).not.toHaveBeenCalled();
});

test("the folder menu switches the folder between the list and the grid", async () => {
  const view = renderFolder();

  await openMenu(view);
  fireEvent.click(view.getByRole("menuitemradio", { name: "Grid" }));
  await waitFor(() => expect(setFolderView).toHaveBeenCalledWith("work", "icons"));
  view.unmount();

  const grid = renderFolder({ folderView: "icons" });
  await openMenu(grid);
  fireEvent.click(grid.getByRole("menuitemradio", { name: "List" }));
  await waitFor(() => expect(setFolderView).toHaveBeenCalledWith("work", "list"));
});

test("the folder menu turns titles off in the grid and URLs on in the list, keeping the rest of the display", async () => {
  const grid = renderFolder({ display: { icon: "original", showTitle: true, minHeight: 12 }, folderView: "icons" });

  await openMenu(grid);
  expect(grid.queryByRole("menuitemcheckbox", { name: "Show URL" })).toBeNull();
  fireEvent.click(grid.getByRole("menuitemcheckbox", { name: "Show title" }));
  await waitFor(() =>
    expect(setFolderDisplay).toHaveBeenCalledWith("work", { icon: "original", showTitle: false, minHeight: 12 }),
  );
  grid.unmount();

  const list = renderFolder({ display: { icon: "dash", showTitle: true } });
  await openMenu(list);
  expect(list.queryByRole("menuitemcheckbox", { name: "Show title" })).toBeNull();
  fireEvent.click(list.getByRole("menuitemcheckbox", { name: "Show URL" }));
  await waitFor(() =>
    expect(setFolderDisplay).toHaveBeenCalledWith("work", { icon: "dash", showTitle: true, showUrl: true }),
  );
});

test("the folder menu deletes the folder", async () => {
  const view = renderFolder();

  await openMenu(view);
  fireEvent.click(view.getByRole("menuitem", { name: "Delete folder" }));
  await waitFor(() => expect(deleteFolder).toHaveBeenCalledWith(folder));
});

test("a top-level folder cannot be renamed or deleted from its menu", async () => {
  const view = renderFolder({ target: { ...folder, parentId: "0" }, isEditMode: true });

  await openMenu(view);
  expect(view.queryByRole("menuitem", { name: "Edit" })).toBeNull();
  expect(view.queryByRole("menuitem", { name: "Delete folder" })).toBeNull();
  fireEvent.click(view.getByRole("button", { name: "Work", hidden: true }));
  expect(view.queryByLabelText("Folder name")).toBeNull();
});

test("the folder's name opens its rename form in edit mode, with the name selected", () => {
  const view = renderFolder({ isEditMode: true });

  fireEvent.click(view.getByRole("button", { name: "Work", hidden: true }));
  const input = view.getByLabelText("Folder name") as HTMLInputElement;
  expect(input.value).toBe("Work");
  expect(document.activeElement).toBe(input);
  expect(input.closest("form")?.hasAttribute("data-inline-bookmark-editor")).toBe(true);
  expect(input.closest("form")?.hasAttribute("data-bookmark-draft")).toBe(true);
});

async function renameFolder(view: ReturnType<typeof renderFolder>) {
  await openMenu(view);
  fireEvent.click(view.getByRole("menuitem", { name: "Edit" }));
  const input = view.getByLabelText("Folder name") as HTMLInputElement;
  fireEvent.change(input, { target: { value: "Projects" } });
  return input;
}

test("the rename form of a folder saves with Enter", async () => {
  const view = renderFolder();

  fireEvent.keyDown(await renameFolder(view), { key: "Enter" });
  await waitFor(() => expect(updateTitle).toHaveBeenCalledWith("work", "Projects"));
  await waitFor(() => expect(view.queryByLabelText("Folder name")).toBeNull());
});

test("the rename form of a folder saves with its button", async () => {
  const view = renderFolder();

  await renameFolder(view);
  fireEvent.click(view.getByRole("button", { name: "Save" }));
  await waitFor(() => expect(updateTitle).toHaveBeenCalledWith("work", "Projects"));
  await waitFor(() => expect(view.queryByLabelText("Folder name")).toBeNull());
});

test("the rename form of a folder closes without saving on Escape or Cancel", async () => {
  const view = renderFolder();

  fireEvent.keyDown(await renameFolder(view), { key: "Escape" });
  expect(view.queryByLabelText("Folder name")).toBeNull();

  await renameFolder(view);
  fireEvent.click(view.getByRole("button", { name: "Cancel" }));
  expect(view.queryByLabelText("Folder name")).toBeNull();
  expect(updateTitle).not.toHaveBeenCalled();
  expect(view.getByText("Work")).toBeTruthy();
});

async function openItemMenu(view: ReturnType<typeof renderFolder>, name: string) {
  fireEvent.click(view.getByRole("button", { name: `${name} Actions` }));
  await view.findByRole("menu");
}

test("the menu of a bookmark deletes it", async () => {
  const view = renderFolder();

  await openItemMenu(view, "Docs");
  fireEvent.click(view.getByRole("menuitem", { name: "Delete" }));
  await waitFor(() => expect(deleteItem).toHaveBeenCalledWith(folder.items[1]));
});

test("a bookmark moves down past the next one, and not up past the start of its folder", async () => {
  const onBookmarksChange = vi.fn<() => Promise<void>>(async () => {});
  const view = renderFolder({ onBookmarksChange });
  const [wiki] = view.getAllByRole("button", { name: "Move" });

  fireEvent.keyDown(wiki!, { key: "ArrowUp", altKey: true });
  expect(moveItem).not.toHaveBeenCalled();
  fireEvent.keyDown(wiki!, { key: "ArrowDown", altKey: true });
  await waitFor(() => expect(moveItem).toHaveBeenCalledWith(folder.items[0], { index: 2, parentId: "work" }));
  await waitFor(() => expect(onBookmarksChange).toHaveBeenCalledOnce());
});

async function editBookmark(view: ReturnType<typeof renderFolder>) {
  await openItemMenu(view, "Wiki");
  fireEvent.click(view.getByRole("menuitem", { name: "Edit" }));
  return {
    title: view.getByLabelText("Title") as HTMLInputElement,
    url: view.getByLabelText("URL") as HTMLInputElement,
  };
}

test("the menu of a bookmark opens its editor with the title selected", async () => {
  const view = renderFolder();

  const { title, url } = await editBookmark(view);
  expect(title.value).toBe("Wiki");
  expect(url.value).toBe("https://wiki.example/home");
  expect(document.activeElement).toBe(title);
  expect(title.closest("form")?.hasAttribute("data-inline-bookmark-editor")).toBe(true);
  expect(title.closest("form")?.hasAttribute("data-bookmark-draft")).toBe(true);
});

test("in the grid, the editor of a bookmark floats over the page and its tile stays", async () => {
  const view = renderFolder({ defaultView: "icons" });

  const { title } = await editBookmark(view);
  expect(title.value).toBe("Wiki");
  expect(view.getByRole("link", { name: "Wiki" })).toBeTruthy();
  expect(title.closest("form")?.hasAttribute("data-inline-bookmark-editor")).toBe(true);
  expect(title.closest("[role=dialog]")).not.toBeNull();
  fireEvent.keyDown(title, { key: "Escape" });
  await waitFor(() => expect(view.queryByLabelText("Title")).toBeNull());
  expect(view.getByRole("link", { name: "Wiki" })).toBeTruthy();
});

test("in the grid, the add tile opens its form in a popover and Escape closes it", async () => {
  const view = renderFolder({ defaultView: "icons" });

  fireEvent.click(view.getByRole("button", { name: "Add bookmark" }));
  const title = await view.findByLabelText("Title");
  expect(title.closest("[role=dialog]")).not.toBeNull();
  expect(view.getByRole("button", { name: "Add bookmark" })).toBeTruthy();
  fireEvent.keyDown(title, { key: "Escape" });
  await waitFor(() => expect(view.queryByLabelText("Title")).toBeNull());
});

test("a bookmark opens its editor from its link in edit mode", () => {
  const view = renderFolder({ isEditMode: true });

  fireEvent.click(view.getByRole("link", { name: "Wiki" }));
  expect((view.getByLabelText("Title") as HTMLInputElement).value).toBe("Wiki");
});

test("the editor of a bookmark saves with Enter and with its button", async () => {
  const view = renderFolder();

  const first = await editBookmark(view);
  fireEvent.change(first.title, { target: { value: "Team wiki" } });
  fireEvent.keyDown(first.title, { key: "Enter" });
  await waitFor(() =>
    expect(updateItem).toHaveBeenCalledWith(folder.items[0], { title: "Team wiki", url: "https://wiki.example/home" }),
  );
  await waitFor(() => expect(view.queryByLabelText("Title")).toBeNull());

  const second = await editBookmark(view);
  fireEvent.change(second.url, { target: { value: "wiki.example/new" } });
  fireEvent.click(view.getByRole("button", { name: "Save" }));
  await waitFor(() =>
    expect(updateItem).toHaveBeenLastCalledWith(folder.items[0], { title: "Wiki", url: "wiki.example/new" }),
  );
});

test("the editor of a bookmark refuses an address it cannot open", async () => {
  const view = renderFolder();

  const { url } = await editBookmark(view);
  fireEvent.change(url, { target: { value: "not a url" } });
  expect(view.getByRole("alert").textContent).toBe("Check the web address. For example: https://example.com");
  expect(url.getAttribute("aria-invalid")).toBe("true");
  expect(view.getByRole("button", { name: "Save" }).hasAttribute("disabled")).toBe(true);
  fireEvent.keyDown(url, { key: "Enter" });
  expect(updateItem).not.toHaveBeenCalled();
});

test("the editor of a bookmark closes without saving on Escape or Cancel", async () => {
  const view = renderFolder();

  fireEvent.keyDown((await editBookmark(view)).title, { key: "Escape" });
  expect(view.queryByLabelText("Title")).toBeNull();

  await editBookmark(view);
  fireEvent.click(view.getByRole("button", { name: "Cancel" }));
  expect(view.queryByLabelText("Title")).toBeNull();
  expect(updateItem).not.toHaveBeenCalled();
});
