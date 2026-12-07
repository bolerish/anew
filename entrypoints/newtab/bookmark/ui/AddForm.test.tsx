import { fireEvent, render } from "@testing-library/react";
import { expect, test, vi } from "vitest";
import { getMessages } from "~shared/i18n";

import type { FolderDisplay } from "../../settings/bookmark/model/settings";
import { BookmarkProvider } from "../model/Provider";
import type { BookmarkIconDisplayMode } from "../model/types";
import { useAddForm } from "../model/useAddForm";
import { AddForm } from "./AddForm";

vi.mock("~shared/lib/preferences", () => ({ useLanguage: () => getMessages("en") }));

type Setup = {
  parentId: string;
  pageIcon: BookmarkIconDisplayMode;
  folderDisplays?: Record<string, FolderDisplay>;
};

function OpenAddForm({ parentId }: { parentId: string }) {
  const form = useAddForm({ parentId, onCreated: async () => {} });
  return (
    <>
      <button type="button" onClick={form.toggleForm}>
        Open
      </button>
      <AddForm form={form} />
    </>
  );
}

function renderedIcon({ parentId, pageIcon, folderDisplays }: Setup) {
  const view = render(
    <BookmarkProvider
      bookmarkIconMode={pageIcon}
      folderDisplays={folderDisplays}
      folderViews={{}}
      defaultView="list"
      folders={[]}
      isSearchActive={false}
      isEditMode={false}
      onBookmarksChange={async () => {}}
      visibleFolders={[]}
    >
      <OpenAddForm parentId={parentId} />
    </BookmarkProvider>,
  );
  fireEvent.click(view.getByRole("button", { name: "Open" }));
  const slot = view.container.querySelector("form > [aria-hidden='true']");
  if (!slot) return "none";
  if (slot.textContent === "—") return "dash";
  if (slot.querySelector(":scope > span > svg")) return "dot";
  if (slot.querySelector(":scope > svg")) return "original";
  return "unknown";
}

test.each<[string, Setup, string]>([
  [
    "no folder shows the page's icons",
    { parentId: "", pageIcon: "dot", folderDisplays: { "": { icon: "original", showTitle: true } } },
    "dot",
  ],
  [
    "a folder with no saved display shows the page's icons",
    { parentId: "work", pageIcon: "dash", folderDisplays: { home: { icon: "original", showTitle: true } } },
    "dash",
  ],
  [
    "a folder on a page with no saved displays shows the page's icons",
    { parentId: "work", pageIcon: "original" },
    "original",
  ],
  [
    "a folder with its own icons shows them over the page's",
    { parentId: "work", pageIcon: "dot", folderDisplays: { work: { icon: "original", showTitle: true } } },
    "original",
  ],
  [
    "a folder that hides its icons shows none on an icon page",
    { parentId: "work", pageIcon: "dash", folderDisplays: { work: { icon: "none", showTitle: true } } },
    "none",
  ],
  [
    "a folder with icons shows them on a page that hides icons",
    { parentId: "work", pageIcon: "none", folderDisplays: { work: { icon: "dot", showTitle: true } } },
    "dot",
  ],
  [
    "a folder whose icons are the page's shows the page's icons",
    { parentId: "work", pageIcon: "none", folderDisplays: {} },
    "none",
  ],
])("the add form of %s", (_name, setup, icon) => {
  expect(renderedIcon(setup)).toBe(icon);
});
