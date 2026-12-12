import { expect, test, vi } from "vitest";

import { encodeWallpaper, fitWithin } from "../lib/image";
import {
  customImageStorage,
  EMPTY_LIST_RETRY_MS,
  LIST_REFETCH_MS,
  loadWallpaperList,
  removeCustomImage,
  saveCustomImage,
} from "./wallpaper";

vi.mock("../lib/image", async (importOriginal) => ({
  ...(await importOriginal<typeof import("../lib/image")>()),
  encodeWallpaper: vi.fn<(file: Blob) => Promise<string>>(),
}));

const photo = {
  id: "fog",
  url: "https://images.example.com/fog.jpg",
  author: "Jane Doe",
  authorUrl: "https://example.com/@jane",
  sourceUrl: "https://example.com/photos/fog",
};
function list(...ids: string[]) {
  const photos = [];
  for (const id of ids) photos.push({ ...photo, id });
  return Response.json({ version: 1, photos });
}
const ids = (photos: readonly { id: string }[]) => photos.map(({ id }) => id);

test("the list is fetched once a day and shared by tabs opened in between", async () => {
  let now = 1_800_000_000_000;
  vi.spyOn(Date, "now").mockImplementation(() => now);
  const fetch = vi.fn<typeof globalThis.fetch>().mockImplementation(async () => list("a", "b"));
  vi.stubGlobal("fetch", fetch);

  const [first, second] = await Promise.all([loadWallpaperList(), loadWallpaperList()]);
  expect(ids(first)).toEqual(["a", "b"]);
  expect(second).toEqual(first);
  now += LIST_REFETCH_MS - 1;
  expect(ids(await loadWallpaperList())).toEqual(["a", "b"]);
  expect(fetch).toHaveBeenCalledTimes(1);

  now += 1;
  fetch.mockImplementation(async () => list("c"));
  expect(ids(await loadWallpaperList())).toEqual(["c"]);
  expect(fetch).toHaveBeenCalledTimes(2);
});

test("when the list cannot be loaded, the saved photos stay and the next try waits a day", async () => {
  let now = 1_800_000_000_000;
  vi.spyOn(Date, "now").mockImplementation(() => now);
  const fetch = vi.fn<typeof globalThis.fetch>().mockImplementation(async () => list("a"));
  vi.stubGlobal("fetch", fetch);
  await loadWallpaperList();

  for (const failure of [
    () => Promise.reject(new TypeError("Failed to fetch")),
    async () => new Response("", { status: 404 }),
    async () => new Response("<html>", { status: 200 }),
    async () => Response.json({ version: 2, photos: [] }),
  ]) {
    now += LIST_REFETCH_MS;
    fetch.mockImplementation(failure);
    // oxlint-disable-next-line no-await-in-loop -- Each failure comes a day after the one before.
    expect(ids(await loadWallpaperList())).toEqual(["a"]);
    // oxlint-disable-next-line no-await-in-loop
    expect(ids(await loadWallpaperList())).toEqual(["a"]);
  }
  expect(fetch).toHaveBeenCalledTimes(5);
});

test("without a saved list, a failure means no photo rather than an error", async () => {
  vi.stubGlobal("fetch", vi.fn<typeof globalThis.fetch>().mockRejectedValue(new TypeError("Failed to fetch")));
  expect(await loadWallpaperList()).toEqual([]);
});

test("a list that never loaded is asked for again after an hour, so one published later is not missed", async () => {
  let now = 1_800_000_000_000;
  vi.spyOn(Date, "now").mockImplementation(() => now);
  const fetch = vi.fn<typeof globalThis.fetch>().mockImplementation(async () => new Response("", { status: 404 }));
  vi.stubGlobal("fetch", fetch);
  expect(await loadWallpaperList()).toEqual([]);

  now += EMPTY_LIST_RETRY_MS - 1;
  expect(await loadWallpaperList()).toEqual([]);
  expect(fetch).toHaveBeenCalledTimes(1);

  now += 1;
  fetch.mockImplementation(async () => list("a"));
  expect(ids(await loadWallpaperList())).toEqual(["a"]);
  expect(fetch).toHaveBeenCalledTimes(2);
});

test("a picked image is saved, and a file that is not an image, or cannot be read, keeps the previous one", async () => {
  vi.mocked(encodeWallpaper).mockResolvedValueOnce("data:image/jpeg;base64,first");
  expect(await saveCustomImage(new File(["x"], "first.png", { type: "image/png" }))).toBeNull();
  expect(await customImageStorage.getValue()).toBe("data:image/jpeg;base64,first");

  expect(await saveCustomImage(new File(["x"], "notes.txt", { type: "text/plain" }))).toBe("notImage");
  vi.mocked(encodeWallpaper).mockRejectedValueOnce(new Error("The source image cannot be decoded."));
  expect(await saveCustomImage(new File(["x"], "broken.jpg", { type: "image/jpeg" }))).toBe("unreadable");
  expect(await customImageStorage.getValue()).toBe("data:image/jpeg;base64,first");

  await removeCustomImage();
  expect(await customImageStorage.getValue()).toBeNull();
});

test("a large image is scaled to 2560 pixels on its long edge, and a small one keeps its size", () => {
  expect(fitWithin(5120, 2880, 2560)).toEqual({ width: 2560, height: 1440 });
  expect(fitWithin(3000, 6000, 2560)).toEqual({ width: 1280, height: 2560 });
  expect(fitWithin(800, 600, 2560)).toEqual({ width: 800, height: 600 });
});
