import { fireEvent, render, waitFor } from "@testing-library/react";
import { expect, test, vi } from "vitest";
import { getMessages } from "~shared/i18n";

import { deleteFolder, updateTitle } from "../api/update";
import { BookmarkProvider } from "../model/Provider";
import type { BookmarkSubfolder } from "../model/types";
import { Subfolders } from "./Subfolders";

vi.mock("~shared/lib/preferences", () => ({ useLanguage: () => getMessages("en") }));
vi.mock("~shared/lib/theme", () => ({ useTheme: () => ({ theme: "light" }) }));
vi.mock("../api/update", () => ({
  deleteFolder: vi.fn<() => Promise<void>>(async () => {}),
  updateTitle: vi.fn<() => Promise<void>>(async () => {}),
}));

const item = (id: string, title: string, parentId: string) => ({ id, title, url: `https://${id}.example`, parentId });
const subfolders: BookmarkSubfolder[] = [
  {
    id: "tools",
    title: "Tools",
    count: 2,
    items: [item("wiki", "Wiki", "tools"), item("docs", "Docs", "tools")],
    subfolders: [{ id: "deep", title: "Deep", count: 1, items: [item("note", "Note", "deep")], subfolders: [] }],
  },
  { id: "empty", title: "Empty", count: 0, items: [], subfolders: [] },
];

function renderSubfolders({ isEditMode = false, isSearchActive = false } = {}) {
  const view = render(
    <BookmarkProvider
      bookmarkIconMode="original"
      folderViews={{}}
      defaultView="list"
      folders={[]}
      isSearchActive={isSearchActive}
      isEditMode={isEditMode}
      onBookmarksChange={async () => {}}
      visibleFolders={[]}
    >
      <Subfolders subfolders={subfolders} />
    </BookmarkProvider>,
  );
  return view;
}

test("a subfolder opens in place as a tree, and its folders open the same way", () => {
  const { getByRole, queryByText } = renderSubfolders();

  const tools = getByRole("button", { name: "Tools Expand or collapse folder" });
  expect(tools.getAttribute("aria-expanded")).toBe("false");
  expect(queryByText("Wiki")).toBeNull();

  fireEvent.click(tools);
  expect(tools.getAttribute("aria-expanded")).toBe("true");
  expect(getByRole("link", { name: "Wiki" }).getAttribute("href")).toBe("https://wiki.example");
  expect(getByRole("link", { name: "Docs" })).toBeTruthy();
  expect(queryByText("Note")).toBeNull();

  fireEvent.click(getByRole("button", { name: "Deep Expand or collapse folder" }));
  expect(getByRole("link", { name: "Note" })).toBeTruthy();

  fireEvent.click(tools);
  expect(queryByText("Wiki")).toBeNull();
});

test("a folder with nothing in it has nothing to open", () => {
  const { getByRole } = renderSubfolders();

  expect(getByRole("button", { name: "Empty Expand or collapse folder" }).hasAttribute("disabled")).toBe(true);
});

test("the name of a subfolder opens and closes it like its toggle", () => {
  const { getByRole, queryByText } = renderSubfolders();

  fireEvent.click(getByRole("button", { name: "Tools", hidden: true }));
  expect(getByRole("link", { name: "Wiki" })).toBeTruthy();

  fireEvent.click(getByRole("button", { name: "Tools", hidden: true }));
  expect(queryByText("Wiki")).toBeNull();
});

test("subfolders are hidden while searching", () => {
  const { queryByRole } = renderSubfolders({ isSearchActive: true });

  expect(queryByRole("button")).toBeNull();
});

test("the menu of a subfolder edits its name or deletes it", async () => {
  const { findByRole, getByRole, getByLabelText, queryByLabelText } = renderSubfolders();

  fireEvent.click(getByRole("button", { name: "Tools Folder options" }));
  fireEvent.click(await findByRole("menuitem", { name: "Edit" }));
  expect((getByLabelText("Folder name") as HTMLInputElement).value).toBe("Tools");
  fireEvent.click(getByRole("button", { name: "Cancel" }));
  expect(queryByLabelText("Folder name")).toBeNull();

  fireEvent.click(getByRole("button", { name: "Empty Folder options" }));
  fireEvent.click(await findByRole("menuitem", { name: "Delete folder" }));
  await waitFor(() => expect(deleteFolder).toHaveBeenCalledWith(expect.objectContaining({ id: "empty" })));
});

function renameTools(view: ReturnType<typeof renderSubfolders>) {
  fireEvent.click(view.getByRole("button", { name: "Tools", hidden: true }));
  const input = view.getByLabelText("Folder name") as HTMLInputElement;
  fireEvent.change(input, { target: { value: "Utilities" } });
  return input;
}

test("the name of a subfolder opens its rename form in edit mode, with the name selected", () => {
  const view = renderSubfolders({ isEditMode: true });

  fireEvent.click(view.getByRole("button", { name: "Tools", hidden: true }));
  const input = view.getByLabelText("Folder name") as HTMLInputElement;
  expect(input.value).toBe("Tools");
  expect(document.activeElement).toBe(input);
  expect(input.closest("form")?.hasAttribute("data-inline-bookmark-editor")).toBe(true);
  expect(input.closest("form")?.hasAttribute("data-bookmark-draft")).toBe(true);
  expect(view.getByRole("button", { name: "Tools Expand or collapse folder" })).toBeTruthy();
});

test("the rename form of a subfolder saves with Enter", async () => {
  const view = renderSubfolders({ isEditMode: true });

  fireEvent.keyDown(renameTools(view), { key: "Enter" });
  await waitFor(() => expect(updateTitle).toHaveBeenCalledWith("tools", "Utilities"));
  await waitFor(() => expect(view.queryByLabelText("Folder name")).toBeNull());
});

test("the rename form of a subfolder saves with its button", async () => {
  const view = renderSubfolders({ isEditMode: true });

  renameTools(view);
  fireEvent.click(view.getByRole("button", { name: "Save" }));
  await waitFor(() => expect(updateTitle).toHaveBeenCalledWith("tools", "Utilities"));
  await waitFor(() => expect(view.queryByLabelText("Folder name")).toBeNull());
});

test("the rename form of a subfolder closes without saving on Escape", () => {
  const view = renderSubfolders({ isEditMode: true });

  fireEvent.keyDown(renameTools(view), { key: "Escape" });
  expect(view.queryByLabelText("Folder name")).toBeNull();
  expect(updateTitle).not.toHaveBeenCalled();
});
