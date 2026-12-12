import { fireEvent, render, waitFor } from "@testing-library/react";
import { expect, test, vi } from "vitest";
import { preferenceDefaults, preferenceStorage, type Preferences } from "~shared/lib/preferences";

import { customImageStorage } from "../model/wallpaper";
import { Wallpaper } from "./Wallpaper";

const photo = {
  id: "fog",
  url: "https://images.example.com/fog.jpg",
  author: "Jane Doe",
  authorUrl: "https://example.com/@jane",
  sourceUrl: "https://example.com/photos/fog",
};

async function renderWallpaper(preferences: Partial<Preferences>) {
  await preferenceStorage.setValue({ ...preferenceDefaults, ...preferences });
  return render(<Wallpaper />);
}

test("today's photo is drawn behind the page, hidden from assistive technology, and fades in once loaded", async () => {
  vi.stubGlobal("fetch", vi.fn<typeof fetch>().mockResolvedValue(Response.json({ version: 1, photos: [photo] })));
  const { container } = await renderWallpaper({ wallpaper: "daily", wallpaperOpacity: 40 });

  await waitFor(() => expect(container.querySelector("img")?.getAttribute("src")).toBe(photo.url));
  const image = container.querySelector("img")!;
  expect(image.closest('[aria-hidden="true"]')).not.toBeNull();
  expect(image.getAttribute("style") ?? "").not.toContain("0.4");
  fireEvent.load(image);
  await waitFor(() => expect(image.getAttribute("style")).toContain("0.4"));
});

test("the user's own image is drawn when one is saved", async () => {
  await customImageStorage.setValue("data:image/jpeg;base64,mine");
  const { container } = await renderWallpaper({ wallpaper: "custom" });

  await waitFor(() => expect(container.querySelector("img")?.getAttribute("src")).toBe("data:image/jpeg;base64,mine"));
});

test("nothing is drawn when the wallpaper is off, has no image, or the list cannot be loaded", async () => {
  await customImageStorage.setValue("data:image/jpeg;base64,mine");
  const fetch = vi.fn<typeof globalThis.fetch>().mockRejectedValue(new TypeError("Failed to fetch"));
  vi.stubGlobal("fetch", fetch);
  const off = await renderWallpaper({ wallpaper: "off" });
  await waitFor(() => expect(off.container.innerHTML).toBe(""));
  off.unmount();

  await customImageStorage.setValue(null);
  const empty = await renderWallpaper({ wallpaper: "custom" });
  await waitFor(() => expect(empty.container.innerHTML).toBe(""));
  empty.unmount();
  expect(fetch).not.toHaveBeenCalled();

  const failed = await renderWallpaper({ wallpaper: "daily" });
  await waitFor(() => expect(fetch).toHaveBeenCalledTimes(1));
  await waitFor(() => expect(failed.container.innerHTML).toBe(""));
});
