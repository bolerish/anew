import { expect, test } from "vitest";
import { PREFERENCES_STORAGE_KEY } from "~shared/lib/preference-keys";
import { sanitizePreferences } from "~shared/lib/preferences";

import { storage } from "#imports";

import { keepRssOffForUpdaters } from "./rss-migration";

async function stored() {
  return sanitizePreferences(await storage.getItem(PREFERENCES_STORAGE_KEY));
}

test("someone who updates from a version without RSS keeps the page they know, and their settings", async () => {
  await storage.setItem(PREFERENCES_STORAGE_KEY, { language: "ko", width: 70 });
  await keepRssOffForUpdaters("update", "1.2.1");
  expect(await stored()).toMatchObject({ rssEnabled: false, language: "ko", width: 70 });
});

test("it also works when nothing was saved before", async () => {
  await storage.removeItem(PREFERENCES_STORAGE_KEY);
  await keepRssOffForUpdaters("update", "1.1.3");
  expect((await stored()).rssEnabled).toBe(false);
});

test("a new installation, and an update from a version that has RSS, leave the setting alone", async () => {
  await storage.setItem(PREFERENCES_STORAGE_KEY, { rssEnabled: true });
  await keepRssOffForUpdaters("install");
  await keepRssOffForUpdaters("update", "1.3.0");
  await keepRssOffForUpdaters("update", "1.4.2");
  await keepRssOffForUpdaters("update", "2.0.0");
  expect((await stored()).rssEnabled).toBe(true);
});
