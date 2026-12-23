import { beforeEach, expect, test, vi } from "vitest";
import { preferenceStorage } from "~shared/lib/preferences";
import { themeStorage } from "~shared/lib/theme";

import { browser } from "#imports";

import { sourcesStorage } from "../../../feed/model/store";
import { weatherSettings } from "../../../weather/model/weather";
import { appearanceStorage } from "../../appearance/model/storage";
import { bookmarkSettingsStorage } from "../../bookmark/model/settings";
import { timeStorage } from "../../format/model/time";
import { BACKUP_FORMAT, BACKUP_VERSION, exportSettings, importSettings } from "./backup";

// The fake browser has no bookmarks; a browser always has a tree, if only an empty one.
beforeEach(() => {
  vi.spyOn(browser.bookmarks, "getTree").mockResolvedValue([{ id: "0", title: "", children: [] }] as never);
});

function file(settings: unknown, version = BACKUP_VERSION) {
  return JSON.stringify({ format: BACKUP_FORMAT, version, settings });
}

test("settings exported from one browser come back the same in a fresh one", async () => {
  await preferenceStorage.setValue({ ...(await preferenceStorage.getValue()), language: "ja", width: 70 });
  await themeStorage.setValue("dark");
  await appearanceStorage.setValue({ ...(await appearanceStorage.getValue()), cornerRadius: 6, fontScale: 1.2 });
  await timeStorage.setValue({ showTime: false, showTimeSeconds: true, timeFormat: "24h" });
  const backup = await exportSettings();

  await preferenceStorage.removeValue();
  await themeStorage.removeValue();
  await appearanceStorage.removeValue();
  await timeStorage.removeValue();
  expect(await importSettings(backup)).toBe("imported");

  expect(await preferenceStorage.getValue()).toMatchObject({ language: "ja", width: 70 });
  expect(await themeStorage.getValue()).toBe("dark");
  expect(await appearanceStorage.getValue()).toMatchObject({ cornerRadius: 6, fontScale: 1.2 });
  expect(await timeStorage.getValue()).toEqual({ showTime: false, showTimeSeconds: true, timeFormat: "24h" });
});

test("the file holds every setting that can move between browsers", async () => {
  const { settings } = JSON.parse(await exportSettings());
  expect(Object.keys(settings).toSorted()).toEqual([
    "appearance",
    "bookmarks",
    "date",
    "preferences",
    "rss",
    "shortcut",
    "theme",
    "time",
    "weather",
  ]);
});

test("a setting the file leaves out keeps its value", async () => {
  await themeStorage.setValue("light");
  await preferenceStorage.setValue({ ...(await preferenceStorage.getValue()), width: 60 });
  expect(await importSettings(file({ preferences: { width: 90 } }))).toBe("imported");
  expect(await themeStorage.getValue()).toBe("light");
  expect((await preferenceStorage.getValue()).width).toBe(90);
});

test("values that do not fit are repaired like stored ones instead of breaking the page", async () => {
  const imported = await importSettings(
    file({
      preferences: { language: "xx", width: 500, rssInterval: 7 },
      theme: "purple",
      appearance: { cornerRadius: 99, fontScale: "big" },
    }),
  );
  expect(imported).toBe("imported");
  expect(await preferenceStorage.getValue()).toMatchObject({ width: 100, rssInterval: 180 });
  expect(await themeStorage.getValue()).toBe("system");
  expect(await appearanceStorage.getValue()).toMatchObject({ cornerRadius: 12, fontScale: 1 });
});

test("imported appearance reaches the page at once", async () => {
  await importSettings(file({ appearance: { cornerRadius: 8 } }));
  expect(document.documentElement.style.getPropertyValue("--mds-corner-radius")).toBe("8px");
});

test("a file that is not a settings file changes nothing", async () => {
  await themeStorage.setValue("dark");
  const texts = ["", "not json", "[]", "{}", JSON.stringify({ format: "other", version: 1, settings: {} })];
  expect(await Promise.all(texts.map(importSettings))).toEqual(texts.map(() => "invalid"));
  expect(await importSettings(" ".repeat(1_000_001))).toBe("invalid");
  expect(await themeStorage.getValue()).toBe("dark");
});

test("a file from a later version is refused, and a file with no known setting is empty", async () => {
  await themeStorage.setValue("dark");
  expect(await importSettings(file({ theme: "light" }, BACKUP_VERSION + 1))).toBe("newer");
  expect(await themeStorage.getValue()).toBe("dark");
  expect(await importSettings(file({ unknown: { 1: "icons" } }))).toBe("empty");
});

test("weather arrives switched on only where the location may be sent", async () => {
  const city = { name: "Seoul", latitude: 37.5, longitude: 127 };
  const granted = vi.spyOn(browser.permissions, "getAll");
  granted.mockResolvedValue({ origins: [], permissions: [], data_collection: [] } as never);
  await importSettings(file({ weather: { enabled: true, city } }));
  expect(await weatherSettings.getValue()).toMatchObject({ enabled: false, city });

  granted.mockResolvedValue({ origins: [], permissions: [], data_collection: ["locationInfo"] } as never);
  await importSettings(file({ weather: { enabled: true, city } }));
  expect(await weatherSettings.getValue()).toMatchObject({ enabled: true, city });
});

type Node = { id: string; title: string; children?: Node[]; url?: string };
const folder = (id: string, title: string, children: Node[] = []): Node => ({ id, title, children });
function useTree(...roots: Node[]) {
  vi.spyOn(browser.bookmarks, "getTree").mockResolvedValue([{ id: "0", title: "", children: roots }] as never);
}

// One bookmark set as two browsers hold it: Chrome and Firefox, with other ids and the folders in another order.
const chrome = () =>
  useTree(
    folder("1", "Bookmarks bar", [
      folder("10", "Dev", [folder("11", "React"), folder("12", "Rust")]),
      folder("13", "News"),
    ]),
  );
const imported = () =>
  useTree(
    folder("toolbar_____", "Bookmarks Toolbar", [
      folder("80", "News"),
      folder("81", "Dev", [folder("82", "Rust"), folder("83", "React")]),
    ]),
  );

test("folder settings land on the folders with the same path in another browser", async () => {
  chrome();
  await bookmarkSettingsStorage.setValue({
    folderViews: { "10": "icons" },
    layouts: { "1": { columns: [["13"], ["10"]], widths: [1, 2], rows: [0, 0] } },
    defaultView: "icons",
    initialColumns: 2,
  });
  const backup = await exportSettings();
  await bookmarkSettingsStorage.removeValue();

  imported();
  expect(await importSettings(backup)).toBe("imported");

  expect(await bookmarkSettingsStorage.getValue()).toMatchObject({
    folderViews: { "81": "icons" },
    layouts: { toolbar_____: { columns: [["80"], ["81"]], widths: [1, 2] } },
    defaultView: "icons",
    initialColumns: 2,
  });
});

test("RSS folders follow their paths and the feeds switched off follow their addresses", async () => {
  chrome();
  await sourcesStorage.setValue({ folderIds: ["11", "13"], disabled: ["https://a.example/feed"] });
  const backup = await exportSettings();
  await sourcesStorage.removeValue();

  imported();
  expect(await importSettings(backup)).toBe("imported");

  expect(await sourcesStorage.getValue()).toEqual({ folderIds: ["83", "80"], disabled: ["https://a.example/feed"] });
});

test("folders this browser lacks are skipped, and the rest are still imported", async () => {
  chrome();
  await bookmarkSettingsStorage.setValue({
    folderViews: { "11": "icons", "13": "icons" },
    layouts: {},
    defaultView: "list",
    initialColumns: 1,
  });
  await sourcesStorage.setValue({ folderIds: ["11", "13"], disabled: [] });
  const backup = await exportSettings();
  await bookmarkSettingsStorage.removeValue();
  await sourcesStorage.removeValue();

  useTree(folder("toolbar_____", "Bookmarks Toolbar", [folder("80", "News")]));
  expect(await importSettings(backup)).toBe("partial");

  expect((await bookmarkSettingsStorage.getValue()).folderViews).toEqual({ "80": "icons" });
  expect((await sourcesStorage.getValue()).folderIds).toEqual(["80"]);
});

test("settings already saved for other folders stay when a file is imported", async () => {
  chrome();
  await bookmarkSettingsStorage.setValue({
    folderViews: { "11": "icons" },
    layouts: {},
    defaultView: "list",
    initialColumns: 1,
  });
  const backup = await exportSettings();

  imported();
  await bookmarkSettingsStorage.setValue({
    folderViews: { "80": "icons" },
    layouts: {},
    defaultView: "list",
    initialColumns: 1,
  });
  await importSettings(backup);

  expect((await bookmarkSettingsStorage.getValue()).folderViews).toEqual({ "80": "icons", "83": "icons" });
});

test("RSS keeps its folders when none of the chosen ones exist here", async () => {
  chrome();
  await sourcesStorage.setValue({ folderIds: ["11"], disabled: [] });
  const backup = await exportSettings();

  useTree(folder("toolbar_____", "Bookmarks Toolbar", [folder("80", "Other")]));
  await sourcesStorage.setValue({ folderIds: ["80"], disabled: [] });
  expect(await importSettings(backup)).toBe("partial");

  expect((await sourcesStorage.getValue()).folderIds).toEqual(["80"]);
});

test("a folder that shares its path with a sibling is not matched to either", async () => {
  useTree(folder("1", "Bookmarks bar", [folder("10", "Twin"), folder("11", "Twin")]));
  await bookmarkSettingsStorage.setValue({
    folderViews: { "10": "icons" },
    layouts: {},
    defaultView: "list",
    initialColumns: 1,
  });
  expect(JSON.parse(await exportSettings()).settings.bookmarks.folders).toEqual([]);
});
