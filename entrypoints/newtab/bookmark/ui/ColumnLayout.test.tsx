import { act, fireEvent, render, screen } from "@testing-library/react";
import { beforeEach, expect, test, vi } from "vitest";
import { getMessages } from "~shared/i18n";

import type { BookmarkSettings } from "../../settings/bookmark/model/schema";
import { defaults, saveColumnLayout } from "../../settings/bookmark/model/settings";
import type { BookmarkFolder } from "../model/types";
import { Bookmark } from "./Bookmark";

vi.mock("~shared/lib/preferences", () => ({
  useLanguage: () => getMessages("en"),
  usePreferences: () => ({ folderDividers: false }),
}));
vi.mock("~shared/lib/theme", () => ({ useTheme: () => ({ theme: "light" }) }));
vi.mock("../../settings/bookmark/model/settings", async (importOriginal) => ({
  ...(await importOriginal<typeof import("../../settings/bookmark/model/settings")>()),
  saveColumnLayout: vi.fn<typeof saveColumnLayout>(async () => {}),
}));

type Layout = BookmarkSettings["layouts"][string];
type PageState = {
  ids: string;
  layout?: Layout;
  initialColumns?: BookmarkSettings["initialColumns"];
  sourceId?: string;
};

beforeEach(() => {
  vi.mocked(saveColumnLayout).mockClear();
  // jsdom has no pointer capture.
  HTMLElement.prototype.setPointerCapture = vi.fn<() => void>();
  HTMLElement.prototype.releasePointerCapture = vi.fn<() => void>();
});

function createFolder(id: string): BookmarkFolder {
  const item = { id: `${id}1`, parentId: id, title: `${id}1`, url: `https://${id}.example/`, bookmarkIndex: 0 };
  return { id, parentId: "1", title: id, displayTitle: id, subfolders: [], items: [item] };
}

function Page({ ids, layout, initialColumns = 1, sourceId = "1" }: PageState) {
  const folders = [...ids].map(createFolder);
  const layouts: BookmarkSettings["layouts"] = layout ? { [sourceId]: layout } : {};
  return (
    <Bookmark
      bookmarkIconMode="dash"
      settings={{ ...defaults, initialColumns, layouts }}
      folders={folders}
      visibleFolders={folders}
      isEditMode={false}
      onBookmarksChange={async () => {}}
      rootTitle={null}
      selectedLocationId={sourceId}
    />
  );
}

async function renderPage(state: PageState) {
  const view = render(<Page {...state} />);
  // The page builds the rows below the first ones a moment later.
  await act(async () => {});
  return view;
}

function getRows() {
  return new Map(
    [...document.querySelectorAll("[id^='bookmark-']:not(#bookmark-content)")].map((row) => [row.id, row]),
  );
}

/** The folders on the page, a string for each column. */
function getColumns() {
  return [...document.querySelectorAll("[data-bookmark-column]")].map((column) =>
    [...column.querySelectorAll("section[id^='folder-']")].map((folder) => folder.id.slice("folder-".length)).join(""),
  );
}

const twoColumns: Layout = {
  columns: [
    ["a", "b"],
    ["c", "d"],
  ],
  widths: [1, 1],
};
const threeColumns: Layout = { columns: [["a"], ["b", "c"], ["d", "e"]], widths: [1, 1, 1] };

test.each<{ name: string; from: PageState; to: PageState; columns: string[]; rebuilt?: string }>([
  { name: "adding a folder first", from: { ids: "abc" }, to: { ids: "xabc" }, columns: ["xabc"], rebuilt: "x" },
  { name: "adding a folder last", from: { ids: "abc" }, to: { ids: "abcx" }, columns: ["abcx"], rebuilt: "x" },
  { name: "deleting the first folder", from: { ids: "abc" }, to: { ids: "bc" }, columns: ["bc"] },
  { name: "changing the order", from: { ids: "abc" }, to: { ids: "bca" }, columns: ["bca"] },
  {
    name: "moving a folder to another column",
    from: { ids: "abcd", layout: twoColumns },
    to: { ids: "abcd", layout: { ...twoColumns, columns: [["b"], ["c", "a", "d"]] } },
    columns: ["b", "cad"],
    rebuilt: "a",
  },
  {
    name: "moving a folder so that those below it start a new row",
    from: {
      ids: "abcdef",
      layout: {
        columns: [
          ["a", "c", "e"],
          ["b", "d", "f"],
        ],
        widths: [1, 1],
      },
    },
    to: {
      ids: "abcdef",
      layout: { columns: [["c"], ["a"], ["e"], ["b", "d", "f"]], widths: [1, 1, 1, 1], rows: [0, 0, 1, 1] },
    },
    columns: ["c", "a", "e", "bdf"],
    // The folder that stays above shares the new row with the moved one.
    rebuilt: "ac",
  },
  {
    name: "deleting the only folder of the first column",
    from: { ids: "abcde", layout: threeColumns },
    to: { ids: "bcde", layout: threeColumns },
    columns: ["bc", "de"],
  },
  {
    name: "moving the only folder of a column away",
    from: { ids: "abcde", layout: threeColumns },
    to: {
      ids: "abcde",
      layout: {
        columns: [
          ["b", "c"],
          ["d", "e", "a"],
        ],
        widths: [1, 1],
      },
    },
    columns: ["bc", "dea"],
    rebuilt: "a",
  },
  {
    name: "moving a folder to a new first column",
    from: {
      ids: "abcde",
      layout: {
        ...twoColumns,
        columns: [
          ["a", "b"],
          ["c", "d", "e"],
        ],
      },
    },
    to: { ids: "abcde", layout: { columns: [["d"], ["a", "b"], ["c", "e"]], widths: [1, 1, 1] } },
    columns: ["d", "ab", "ce"],
    rebuilt: "d",
  },
  {
    name: "more columns",
    from: { ids: "abcd" },
    to: { ids: "abcd", initialColumns: 2 },
    columns: ["ac", "bd"],
    rebuilt: "bd",
  },
])("$name keeps the rows of the other folders", async ({ from, to, columns, rebuilt = "" }) => {
  const view = await renderPage(from);
  const before = getRows();
  view.rerender(<Page {...to} />);

  expect(getColumns()).toEqual(columns);
  const after = [...getRows()];
  expect(after.map(([id]) => id)).toEqual([...columns.join("")].map((id) => `bookmark-${id}1`));
  const changed = after.filter(([id, row]) => before.get(id) !== row).map(([id]) => id);
  expect(changed.sort()).toEqual([...rebuilt].map((id) => `bookmark-${id}1`));
});

test("a change of the folders during a column resize ends it, and no width is saved", async () => {
  const view = await renderPage({ ids: "abcd", layout: twoColumns });
  const start = () => screen.getByRole("separator");
  fireEvent.pointerDown(start(), { pointerId: 1, clientX: 0 });
  fireEvent.pointerMove(start(), { pointerId: 1, clientX: 1 });
  expect(start().getAttribute("aria-valuenow")).not.toBe("50");

  view.rerender(<Page ids="bcd" layout={twoColumns} />);
  expect(start().getAttribute("aria-valuenow")).toBe("50");
  fireEvent.pointerMove(start(), { pointerId: 1, clientX: 2 });
  fireEvent.pointerUp(start(), { pointerId: 1 });

  expect(start().getAttribute("aria-valuenow")).toBe("50");
  expect(saveColumnLayout).not.toHaveBeenCalled();
});

test("another source starts without the open form of the last one", async () => {
  const view = await renderPage({ ids: "ab" });
  fireEvent.click(screen.getAllByRole("button", { name: "Add bookmark" })[0]);
  expect(document.querySelector("[data-bookmark-draft]")).toBeTruthy();

  view.rerender(<Page ids="a" sourceId="2" />);
  expect(document.querySelector("[data-bookmark-draft]")).toBeNull();
});
