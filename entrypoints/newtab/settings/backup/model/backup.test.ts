import { expect, test, vi } from "vitest";
import { preferenceStorage } from "~shared/lib/preferences";
import { themeStorage } from "~shared/lib/theme";

import { browser } from "#imports";

import { weatherSettings } from "../../../weather/model/weather";
import { appearanceStorage } from "../../appearance/model/storage";
import { timeStorage } from "../../format/model/time";
import { BACKUP_FORMAT, BACKUP_VERSION, exportSettings, importSettings } from "./backup";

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

test("the file holds settings that do not depend on a browser's folder ids", async () => {
  const { settings } = JSON.parse(await exportSettings());
  expect(Object.keys(settings).toSorted()).toEqual([
    "appearance",
    "date",
    "preferences",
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
  expect(await importSettings(file({ folderViews: { 1: "icons" } }))).toBe("empty");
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
