import { expect, test, vi } from "vitest";

import { fetchWallpaperList, parseWallpaperList, WALLPAPER_LIST_URL } from "./list";

const photo = {
  id: "fog",
  url: "https://images.example.com/fog.jpg",
  author: "Jane Doe",
  authorUrl: "https://example.com/@jane",
  sourceUrl: "https://example.com/photos/fog",
};

test("the list keeps complete https photos and drops the rest", () => {
  const photos = parseWallpaperList({
    version: 1,
    photos: [
      photo,
      null,
      { ...photo, id: "" },
      { ...photo, id: "no-author", author: "  " },
      { ...photo, id: "http", url: "http://images.example.com/fog.jpg" },
      { ...photo, id: "script", url: "javascript:alert(1)" },
      { ...photo, id: "data", url: "data:image/png;base64,AAAA" },
      { ...photo, id: "http-credit", authorUrl: "http://example.com/@jane" },
      { ...photo, id: "missing-source", sourceUrl: undefined },
      { ...photo, id: "second" },
    ],
  });

  expect(photos.map(({ id }) => id)).toEqual(["fog", "second"]);
  expect(photos[0]).toEqual(photo);
});

test("an address with quotes is encoded, so it cannot break out of the page markup", () => {
  const [parsed] = parseWallpaperList({
    version: 1,
    photos: [{ ...photo, url: 'https://images.example.com/a"b.jpg' }],
  });
  expect(parsed.url).toBe("https://images.example.com/a%22b.jpg");
});

test("a body that is not a version 1 list is rejected as a whole", () => {
  for (const body of [null, [], { photos: [photo] }, { version: 2, photos: [photo] }, { version: 1, photos: {} }]) {
    expect(() => parseWallpaperList(body)).toThrow("Invalid wallpaper list");
  }
});

test("the list is fetched once from its fixed address, and an HTTP error is not retried", async () => {
  const fetch = vi.fn<typeof globalThis.fetch>().mockResolvedValue(Response.json({ version: 1, photos: [photo] }));
  vi.stubGlobal("fetch", fetch);
  expect(await fetchWallpaperList()).toEqual([photo]);
  expect((fetch.mock.calls[0][0] as Request).url).toBe(WALLPAPER_LIST_URL);

  fetch.mockResolvedValue(new Response("", { status: 404 }));
  await expect(fetchWallpaperList()).rejects.toMatchObject({ name: "HTTPError" });
  expect(fetch).toHaveBeenCalledTimes(2);
});
