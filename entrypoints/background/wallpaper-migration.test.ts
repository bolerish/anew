import { expect, test } from "vitest";
import { PREFERENCES_STORAGE_KEY } from "~shared/lib/preference-keys";
import { sanitizePreferences } from "~shared/lib/preferences";

import { storage } from "#imports";

import { keepRssOffForUpdaters } from "./rss-migration";
import { keepWallpaperOffForUpdaters } from "./wallpaper-migration";

async function stored() {
  return sanitizePreferences(await storage.getItem(PREFERENCES_STORAGE_KEY));
}

test("someone who updates from 1.3 keeps the page without a wallpaper, and their settings", async () => {
  await storage.setItem(PREFERENCES_STORAGE_KEY, { language: "ko", width: 70, rssEnabled: false });
  await keepWallpaperOffForUpdaters("update", "1.3.1");
  expect(await stored()).toMatchObject({ wallpaper: "off", language: "ko", width: 70, rssEnabled: false });
});

test("it also works when nothing was saved before", async () => {
  await storage.removeItem(PREFERENCES_STORAGE_KEY);
  await keepWallpaperOffForUpdaters("update", "1.3.0");
  expect((await stored()).wallpaper).toBe("off");
});

test("a new installation, and an update from a version that has the wallpaper, leave the choice alone", async () => {
  await storage.setItem(PREFERENCES_STORAGE_KEY, { wallpaper: "custom" });
  await keepWallpaperOffForUpdaters("install");
  await keepWallpaperOffForUpdaters("update", "1.4.0");
  await keepWallpaperOffForUpdaters("update", "2.0.0");
  expect((await stored()).wallpaper).toBe("custom");

  await storage.removeItem(PREFERENCES_STORAGE_KEY);
  await keepWallpaperOffForUpdaters("install");
  expect((await stored()).wallpaper).toBe("daily");
});

test("an update from before RSS keeps both RSS and the wallpaper off", async () => {
  await storage.setItem(PREFERENCES_STORAGE_KEY, { language: "ja" });
  await keepRssOffForUpdaters("update", "1.2.1");
  await keepWallpaperOffForUpdaters("update", "1.2.1");
  expect(await stored()).toMatchObject({ rssEnabled: false, wallpaper: "off", language: "ja" });
});
