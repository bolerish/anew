import { expect, test } from "vitest";

import type { BookmarkSettings } from "../model/settings";
import { remapCreatedIds } from "./remap";

test("remapCreatedIds moves views, displays, and layouts to the browser's ids and keeps the input", () => {
  const settings: BookmarkSettings = {
    folderViews: { t: "icons", "1": "list" },
    folderDisplays: { t: { icon: "dot", showTitle: true } },
    layouts: { "1": { columns: [["t", "a"], ["t"]], widths: [1, 1] }, t: { columns: [["b"]], widths: [1] } },
    defaultView: "list",
    initialColumns: 1,
  };
  const before = structuredClone(settings);
  expect(remapCreatedIds(settings, new Map([["t", "9"]]))).toEqual({
    folderViews: { "9": "icons", "1": "list" },
    folderDisplays: { "9": { icon: "dot", showTitle: true } },
    layouts: { "1": { columns: [["9", "a"], ["9"]], widths: [1, 1] }, "9": { columns: [["b"]], widths: [1] } },
    defaultView: "list",
    initialColumns: 1,
  });
  expect(settings).toEqual(before);
});

test("remapCreatedIds handles settings without folder displays", () => {
  const settings: BookmarkSettings = { folderViews: {}, layouts: {}, defaultView: "icons", initialColumns: 2 };
  expect(remapCreatedIds(settings, new Map([["t", "9"]]))).toEqual(settings);
});
