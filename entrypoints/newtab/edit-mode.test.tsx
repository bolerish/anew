import { render, fireEvent, screen, waitFor } from "@testing-library/react";
import { test, expect, vi } from "vitest";
import { getMessages } from "~shared/i18n";

import App from "./App";
import { beginEditing, cancelEditing, saveEditing } from "./bookmark/model/edit-session";
const session = vi.hoisted(() => ({
  active: false,
  busy: false,
  failed: false,
  draft: null,
  canUndo: false,
  canRedo: false,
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
vi.mock("~/entrypoints/newtab/bookmark", () => ({
  BookmarkPage: () => null,
  useFolders: () => ({
    folders: [],
    locations: [],
    loadBookmarks: vi.fn<() => Promise<void>>(async () => {}),
    setSelectedLocation: vi.fn<() => void>(),
  }),
}));
vi.mock("~newtab/search", () => ({
  SearchBar: () => null,
  useSearch: () => ({ visibleFolders: [], results: [], query: "" }),
}));
test("E works on folder triggers, inputs retain typing and drafts block completion", async () => {
  const { rerender } = render(<App />);
  const input = document.createElement("input");
  document.body.append(input);
  fireEvent.keyDown(input, { key: "e", code: "KeyE" });
  fireEvent.keyDown(document.body, { key: "e", code: "KeyE", isComposing: true });
  expect(beginEditing).not.toHaveBeenCalled();
  const trigger = document.createElement("button");
  trigger.dataset.folderTrigger = "";
  document.body.append(trigger);
  fireEvent.keyDown(trigger, { key: "e", code: "KeyE" });
  expect(beginEditing).toHaveBeenCalledOnce();
  session.active = true;
  rerender(<App />);
  const draft = document.createElement("div");
  draft.dataset.bookmarkDraft = "";
  draft.append(input);
  document.body.append(draft);
  fireEvent.keyDown(document.body, { key: "Enter" });
  expect(saveEditing).not.toHaveBeenCalled();
  expect(document.activeElement).toBe(input);
  fireEvent.keyDown(document.body, { key: "Escape" });
  expect(cancelEditing).not.toHaveBeenCalled();
  draft.remove();
  fireEvent.keyDown(document.body, { key: "Enter" });
  await waitFor(() => expect(saveEditing).toHaveBeenCalledOnce());
  fireEvent.keyDown(document.body, { key: "Escape" });
  expect(cancelEditing).toHaveBeenCalledOnce();
  trigger.remove();
  session.active = false;
});

const copy = getMessages(navigator.language.split("-")[0]);

function isSettingsOpen() {
  return screen.getByTestId("setting").dataset.open === "true";
}

test("Escape opens the settings when nothing else wants it", () => {
  render(<App />);
  expect(fireEvent.keyDown(document.body, { key: "Escape" })).toBe(false);
  expect(isSettingsOpen()).toBe(true);
  expect(cancelEditing).not.toHaveBeenCalled();
  expect(fireEvent.keyDown(document.body, { key: "Escape" })).toBe(true);
  expect(isSettingsOpen()).toBe(true);
});

test("Escape while editing cancels editing and leaves the settings closed", () => {
  session.active = true;
  vi.mocked(cancelEditing).mockImplementationOnce(() => {
    session.active = false;
  });
  try {
    render(<App />);
    expect(fireEvent.keyDown(document.body, { key: "Escape" })).toBe(false);
    expect(cancelEditing).toHaveBeenCalledOnce();
    expect(isSettingsOpen()).toBe(false);
  } finally {
    session.active = false;
  }
});

test("Escape leaves the settings closed when it was handled, typed, or meant for a draft or a menu", () => {
  render(<App />);
  const handled = (e: Event) => e.preventDefault();
  document.body.addEventListener("keydown", handled);
  fireEvent.keyDown(document.body, { key: "Escape" });
  document.body.removeEventListener("keydown", handled);
  fireEvent.keyDown(document.body, { key: "Escape", isComposing: true });
  const input = document.createElement("input");
  document.body.append(input);
  fireEvent.keyDown(input, { key: "Escape" });
  input.remove();
  for (const attribute of ["data-bookmark-draft", "role"]) {
    const element = document.createElement("div");
    element.setAttribute(attribute, attribute === "role" ? "menu" : "");
    document.body.append(element);
    fireEvent.keyDown(document.body, { key: "Escape" });
    element.remove();
  }
  expect(isSettingsOpen()).toBe(false);
  expect(cancelEditing).not.toHaveBeenCalled();
});

test("Escape on the settings trigger opens the settings", () => {
  render(<App />);
  const trigger = document.createElement("button");
  trigger.dataset.settingsTrigger = "";
  document.body.append(trigger);
  fireEvent.keyDown(trigger, { key: "Escape" });
  trigger.remove();
  expect(isSettingsOpen()).toBe(true);
});

test("editing keys do nothing while the settings are open", () => {
  const { rerender } = render(<App />);
  fireEvent.keyDown(document.body, { key: "Escape" });
  expect(isSettingsOpen()).toBe(true);
  fireEvent.keyDown(document.body, { key: "e", code: "KeyE" });
  expect(beginEditing).not.toHaveBeenCalled();
  session.active = true;
  try {
    rerender(<App />);
    fireEvent.keyDown(document.body, { key: "Enter" });
    fireEvent.keyDown(document.body, { key: "Escape" });
    expect(saveEditing).not.toHaveBeenCalled();
    expect(cancelEditing).not.toHaveBeenCalled();
  } finally {
    session.active = false;
  }
});

test("leaving the page asks first only while editing", () => {
  const { rerender } = render(<App />);
  expect(fireEvent(window, new Event("beforeunload", { cancelable: true }))).toBe(true);
  session.active = true;
  try {
    rerender(<App />);
    expect(fireEvent(window, new Event("beforeunload", { cancelable: true }))).toBe(false);
  } finally {
    session.active = false;
  }
});

test("an open draft counts as unsaved and blocks saving", async () => {
  session.active = true;
  try {
    render(<App />);
    const output = document.querySelector("[data-edit-toolbar] output");
    expect(output?.textContent).toBe(copy.bookmark.noChanges);
    const draft = document.createElement("div");
    draft.dataset.bookmarkDraft = "";
    document.body.append(draft);
    await waitFor(() => expect(output?.textContent).toBe(copy.bookmark.unsavedChanges));
    expect(screen.getByLabelText(copy.bookmark.undo).hasAttribute("disabled")).toBe(true);
    draft.remove();
    await waitFor(() => expect(output?.textContent).toBe(copy.bookmark.noChanges));
  } finally {
    session.active = false;
  }
});
