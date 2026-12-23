import { expect, test } from "vitest";
import { sanitizeAppearanceSettings } from "~newtab/settings/appearance/model/sanitize";

import { storage } from "#imports";

import { APPEARANCE_SETTINGS_STORAGE_KEY } from "../newtab/settings/appearance/model/constants";
import { roundCornersForNewInstalls } from "./corner-radius";

async function stored() {
  return sanitizeAppearanceSettings(await storage.getItem(APPEARANCE_SETTINGS_STORAGE_KEY));
}

test("a new installation starts with 10px corners", async () => {
  await roundCornersForNewInstalls("install");
  expect((await stored()).cornerRadius).toBe(10);
});

test("an update keeps the corners people have, including square ones they never set", async () => {
  await roundCornersForNewInstalls("update");
  expect((await stored()).cornerRadius).toBe(0);
  await storage.setItem(APPEARANCE_SETTINGS_STORAGE_KEY, { cornerRadius: 4 });
  await roundCornersForNewInstalls("update");
  expect((await stored()).cornerRadius).toBe(4);
});

test("an installation does not overwrite a corner setting that is already saved, and keeps the other settings", async () => {
  await storage.setItem(APPEARANCE_SETTINGS_STORAGE_KEY, { cornerRadius: 0, fontScale: 1.2 });
  await roundCornersForNewInstalls("install");
  expect(await stored()).toMatchObject({ cornerRadius: 0, fontScale: 1.2 });
  await storage.setItem(APPEARANCE_SETTINGS_STORAGE_KEY, { fontScale: 1.2 });
  await roundCornersForNewInstalls("install");
  expect(await stored()).toMatchObject({ cornerRadius: 10, fontScale: 1.2 });
});
