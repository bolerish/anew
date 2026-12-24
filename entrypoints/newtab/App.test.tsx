import { render, fireEvent, screen, waitFor } from "@testing-library/react";
import { beforeEach, expect, test, vi } from "vitest";
import { getMessages } from "~shared/i18n";
import { preferenceDefaults, preferenceStorage, type Preferences } from "~shared/lib/preferences";

import App from "./App";
import { beginEditing, cancelEditing, saveEditing, undoEditing } from "./bookmark/model/edit-session";
import { viewStorage } from "./feed";
import { appearanceStorage } from "./settings/appearance";
import { shortcutStorage } from "./settings/shortcut";

const copy = getMessages("en");
const session = vi.hoisted(() => ({
  active: false,
  busy: false,
  failed: false,
  draft: null as null | { settings: object },
  canUndo: false,
  canRedo: false,
}));
const bookmark = vi.hoisted(() => ({ props: null as null | Record<string, unknown> }));
const folders = vi.hoisted(() => ({
  folders: [],
  locations: [
    { id: "bar", title: "Bookmarks bar" },
    { id: "other", title: "Other bookmarks" },
  ],
  selectedLocationId: "other",
  loadBookmarks: async () => {},
  setSelectedLocation: () => {},
}));
vi.mock("./bookmark/model/edit-session", () => ({
  useEditSession: () => session,
  getEditSession: () => session,
  beginEditing: vi.fn<() => Promise<void>>(async () => {}),
  cancelEditing: vi.fn<() => void>(),
  saveEditing: vi.fn<() => Promise<void>>(async () => {}),
  undoEditing: vi.fn<() => void>(),
  redoEditing: vi.fn<() => void>(),
}));
vi.mock("~shared/lib/theme", () => ({ useThemeSync: () => {} }));
vi.mock("~newtab/date", () => ({ DateTime: () => null }));
vi.mock("./weather/ui/Weather", () => ({ Weather: () => null }));
vi.mock("./settings/ui/Setting", () => ({
  Setting: ({ open }: { open: boolean }) => <div data-testid="setting" data-open={String(open)} />,
}));
vi.mock("./bookmark/model/useFolders", () => ({ useFolders: () => folders }));
vi.mock("./bookmark/ui/Bookmark", () => ({
  Bookmark: (props: Record<string, unknown>) => {
    bookmark.props = props;
    return <div data-testid="bookmark" />;
  },
}));
vi.mock("./bookmark/ui/LocationPicker", () => ({ LocationPicker: () => <div data-testid="location-picker" /> }));
vi.mock("./search/ui/SearchBar", () => ({ SearchBar: () => <div data-testid="search-bar" /> }));
vi.mock("./feed/ui/FeedPage", () => ({ FeedPage: () => <div data-testid="feed-page" /> }));

beforeEach(() => {
  Object.assign(session, { active: false, busy: false, failed: false, draft: null, canUndo: false, canRedo: false });
  bookmark.props = null;
  vi.mocked(saveEditing).mockClear();
  vi.mocked(cancelEditing).mockClear();
  vi.mocked(undoEditing).mockClear();
  vi.mocked(beginEditing).mockClear();
});

async function setPreferences(preferences: Partial<Preferences>) {
  await preferenceStorage.setValue({ ...preferenceDefaults, language: "en", ...preferences });
}

function hintKeys() {
  return Array.from(document.querySelectorAll("footer kbd"), (key) => key.textContent);
}

function hintsClass() {
  return document.querySelector("footer kbd")?.closest("div")?.className;
}

function toolbar() {
  const element = document.querySelector<HTMLElement>("[data-edit-toolbar]");
  if (!element) throw new Error("No edit toolbar");
  return element;
}

test("the bookmark page shows the search row, the bookmarks, and its shortcut hints", async () => {
  await setPreferences({});
  render(<App />);
  await waitFor(() => expect(hintKeys()).toEqual(["/", "E", "↑", "↓", "←", "→", "R"]));
  expect(screen.getByTestId("search-bar")).toBeTruthy();
  expect(screen.getByTestId("location-picker")).toBeTruthy();
  expect(screen.queryByTestId("feed-page")).toBeNull();
  expect(screen.getByText(copy.bookmark.skipToBookmarks)).toBeTruthy();
  expect(bookmark.props).toMatchObject({
    disabled: false,
    isEditMode: false,
    bookmarkIconMode: "original",
    rootTitle: "Other bookmarks",
    selectedLocationId: "other",
    isSearchActive: false,
    settings: { folderViews: {}, layouts: {}, defaultView: "list", initialColumns: 1 },
  });
});

test("the search row leaves when search is off and there is one place to pick", async () => {
  await setPreferences({ searchEnabled: false });
  const locations = folders.locations;
  folders.locations = locations.slice(0, 1);
  try {
    render(<App />);
    await waitFor(() => expect(hintKeys()).toEqual(["E", "↑", "↓", "←", "→", "R"]));
    expect(screen.queryByTestId("search-bar")).toBeNull();
    expect(screen.queryByTestId("location-picker")).toBeNull();
  } finally {
    folders.locations = locations;
  }
});

test("the RSS page shows the feed with its own hints", async () => {
  await setPreferences({});
  await viewStorage.setValue("feeds");
  render(<App />);
  await waitFor(() => expect(screen.getByTestId("feed-page")).toBeTruthy());
  expect(hintKeys()).toEqual(["/", "↑", "↓", "←", "→", "B"]);
  expect(screen.queryByTestId("bookmark")).toBeNull();
  expect(screen.queryByText(copy.bookmark.skipToBookmarks)).toBeNull();
});

test("with RSS off the bookmarks are all there is", async () => {
  await setPreferences({ rssEnabled: false });
  await viewStorage.setValue("feeds");
  render(<App />);
  await waitFor(() => expect(hintKeys()).toEqual(["/", "E", "↑", "↓", "←", "→"]));
  expect(screen.getByTestId("bookmark")).toBeTruthy();
  expect(screen.queryByText(copy.feed.feeds)).toBeNull();
});

test("hidden shortcut hints change their style but stay in place", async () => {
  await setPreferences({});
  const { unmount } = render(<App />);
  await waitFor(() => expect(hintKeys()).toHaveLength(7));
  const shownClass = hintsClass();
  unmount();
  await shortcutStorage.setValue({ showShortcutHints: false });
  render(<App />);
  await waitFor(() => expect(hintsClass()).not.toBe(shownClass));
  expect(hintKeys()).toHaveLength(7);
});

test("the edit toolbar is inert until editing starts, then follows the session", async () => {
  await setPreferences({});
  const { rerender } = render(<App />);
  await waitFor(() => expect(hintKeys()).toHaveLength(7));
  expect(toolbar().hasAttribute("inert")).toBe(true);
  expect(toolbar().querySelector("output")?.textContent).toBe(copy.bookmark.noChanges);

  Object.assign(session, { active: true, canUndo: true });
  rerender(<App />);
  expect(toolbar().hasAttribute("inert")).toBe(false);
  expect(toolbar().querySelector("output")?.textContent).toBe(copy.bookmark.unsavedChanges);
  expect(screen.getByLabelText(copy.bookmark.undo).hasAttribute("disabled")).toBe(false);
  expect(screen.getByLabelText(copy.bookmark.redo).hasAttribute("disabled")).toBe(true);
  expect(screen.getByLabelText(copy.bookmark.save).hasAttribute("disabled")).toBe(false);
  expect(screen.getByRole("button", { name: copy.feed.feeds }).hasAttribute("disabled")).toBe(true);
  expect(bookmark.props).toMatchObject({ disabled: false, isEditMode: true });

  fireEvent.click(screen.getByLabelText(copy.bookmark.undo));
  expect(undoEditing).toHaveBeenCalledOnce();
  fireEvent.click(screen.getByLabelText(copy.bookmark.cancel));
  expect(cancelEditing).toHaveBeenCalledOnce();

  Object.assign(session, { busy: true });
  rerender(<App />);
  expect(screen.getByLabelText(copy.bookmark.cancel).hasAttribute("disabled")).toBe(true);
  expect(screen.getByLabelText(copy.bookmark.undo).hasAttribute("disabled")).toBe(true);
  expect(bookmark.props).toMatchObject({ disabled: true, isEditMode: false });
});

test("the bookmarks show the draft settings while editing", async () => {
  await setPreferences({});
  const draftSettings = { folderViews: {}, layouts: {}, defaultView: "icons", initialColumns: 2 };
  Object.assign(session, { active: true, draft: { settings: draftSettings } });
  render(<App />);
  await waitFor(() => expect(hintKeys()).toHaveLength(7));
  expect(bookmark.props?.settings).toBe(draftSettings);
});

test("a failed save shows its message above the toolbar", async () => {
  await setPreferences({});
  Object.assign(session, { active: true, canUndo: true });
  vi.mocked(saveEditing).mockRejectedValueOnce(new Error("quota"));
  vi.spyOn(console, "error").mockImplementation(() => {});
  render(<App />);
  await waitFor(() => expect(hintKeys()).toHaveLength(7));
  fireEvent.click(screen.getByLabelText(copy.bookmark.save));
  await waitFor(() => expect(toolbar().textContent).toContain(copy.bookmark.saveError));
});

test("the page root follows the motion, language, and appearance settings", async () => {
  await setPreferences({ motion: "off", language: "ko" });
  await appearanceStorage.setValue({
    bookmarkIconDisplayMode: "original",
    cornerRadius: 8,
    fontFamily: "Inter",
    fontScale: 1.25,
    headingScale: 1.1,
  });
  render(<App />);
  const root = document.documentElement;
  await waitFor(() => expect(root.lang).toBe("ko"));
  await waitFor(() => expect(root.style.getPropertyValue("--mds-corner-radius")).toBe("8px"));
  expect(root.dataset.bolerishMotion).toBe("off");
  expect(root.dataset.motionReduced).toBe("true");
  expect(root.style.getPropertyValue("--mds-content-scale")).toBe("1.25");
  expect(root.style.getPropertyValue("--bolerish-font-body")).toBe("Inter");
});

test("system motion follows the reduced-motion media query", async () => {
  await setPreferences({ motion: "system" });
  render(<App />);
  const root = document.documentElement;
  await waitFor(() => expect(root.dataset.bolerishMotion).toBe("system"));
  expect(root.dataset.motionReduced).toBe("false");
});

test("on the RSS page Escape still opens the settings, and E does not start editing", async () => {
  await setPreferences({});
  await viewStorage.setValue("feeds");
  render(<App />);
  await waitFor(() => expect(screen.getByTestId("feed-page")).toBeTruthy());
  fireEvent.keyDown(document.body, { key: "e", code: "KeyE" });
  expect(beginEditing).not.toHaveBeenCalled();
  fireEvent.keyDown(document.body, { key: "Escape" });
  expect(screen.getByTestId("setting").dataset.open).toBe("true");
});
