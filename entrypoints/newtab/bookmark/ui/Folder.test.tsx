import { fireEvent, render, waitFor } from "@testing-library/react";
import { expect, test, vi } from "vitest";
import { getMessages } from "~shared/i18n";

import { setFolderDisplay, setFolderView, type FolderDisplay } from "../../settings/bookmark/model/settings";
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

const folder: BookmarkFolder = {
  id: "work",
  parentId: "1",
  title: "Work",
  displayTitle: "Work",
  items: [{ id: "wiki", parentId: "work", title: "Wiki", url: "https://wiki.example/home" }],
  subfolders: [],
};

type Setup = {
  bookmarkIconMode?: BookmarkIconDisplayMode;
  display?: FolderDisplay;
  folderView?: "list" | "icons";
  defaultView?: "list" | "icons";
};

function renderFolder({ bookmarkIconMode = "original", display, folderView, defaultView = "list" }: Setup = {}) {
  return render(
    <BookmarkProvider
      bookmarkIconMode={bookmarkIconMode}
      folderDisplays={display ? { work: display } : undefined}
      folderViews={folderView ? { work: folderView } : {}}
      defaultView={defaultView}
      folders={[folder]}
      isSearchActive={false}
      isEditMode={false}
      onBookmarksChange={async () => {}}
      visibleFolders={[folder]}
    >
      <Folder folder={folder} parentId="1" onMove={() => {}} />
    </BookmarkProvider>,
  );
}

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
  expect(view.getByRole("button", { name: "Add bookmark" }).getAttribute("title")).toBe("Add bookmark");
  expect(view.getByText("Add bookmark")).toBeTruthy();
  await openMenu(view);
  expect(isChecked(view, "menuitemradio", "Grid")).toBe(true);
  expect(isChecked(view, "menuitemcheckbox", "Show title")).toBe(true);
});

test("the folder's own view beats the default view", async () => {
  const view = renderFolder({ defaultView: "icons", folderView: "list" });

  expect(view.getByRole("button", { name: "Add bookmark" }).hasAttribute("title")).toBe(false);
  await openMenu(view);
  expect(isChecked(view, "menuitemradio", "List")).toBe(true);
});

test("a grid folder with titles off hides the titles of its bookmarks and of its add button", async () => {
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
