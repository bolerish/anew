import { fireEvent, render, waitFor } from "@testing-library/react";
import { expect, test, vi } from "vitest";
import { preferenceDefaults, preferenceStorage, type Preferences } from "~shared/lib/preferences";

import { encodeWallpaper } from "../lib/image";
import { customImageStorage } from "../model/wallpaper";
import { WallpaperSettings } from "./WallpaperSettings";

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

async function renderSettings(preferences: Partial<Preferences> = {}) {
  await preferenceStorage.setValue({ ...preferenceDefaults, language: "en", ...preferences });
  return render(<WallpaperSettings />);
}

test("the daily photo is credited to its author and links to its source", async () => {
  vi.stubGlobal("fetch", vi.fn<typeof fetch>().mockResolvedValue(Response.json({ version: 1, photos: [photo] })));
  const { findByRole, getByRole } = await renderSettings();

  expect((await findByRole("button", { name: "Daily photo" })).getAttribute("aria-pressed")).toBe("true");
  expect((await findByRole("link", { name: "Jane Doe" })).getAttribute("href")).toBe(photo.authorUrl);
  expect(getByRole("link", { name: "View original" }).getAttribute("href")).toBe(photo.sourceUrl);
});

test("without a list the daily photo says it is unavailable instead of failing", async () => {
  const { findByText, queryByRole } = await renderSettings();

  await findByText(/Could not load today’s photo/);
  expect(queryByRole("link")).toBeNull();
});

test("switching the source off hides the opacity, and the opacity is saved as it changes", async () => {
  const { findByRole, getByRole, getByText, queryByRole } = await renderSettings({ wallpaper: "custom" });

  const slider = await findByRole("slider");
  expect(getByText("35%")).toBeTruthy();
  fireEvent.keyDown(slider, { key: "ArrowRight" });
  await waitFor(async () => expect((await preferenceStorage.getValue()).wallpaperOpacity).toBe(36));
  await waitFor(() => expect(getByText("36%")).toBeTruthy());

  fireEvent.click(getByRole("button", { name: "Off" }));
  await waitFor(async () => expect((await preferenceStorage.getValue()).wallpaper).toBe("off"));
  await waitFor(() => expect(queryByRole("slider")).toBeNull());
  expect(queryByRole("button", { name: "Choose image" })).toBeNull();

  fireEvent.click(getByRole("button", { name: "My image" }));
  await waitFor(async () => expect((await preferenceStorage.getValue()).wallpaper).toBe("custom"));
  await findByRole("button", { name: "Choose image" });
});

test("a file that is not an image is refused next to the button, and the previous image stays", async () => {
  await customImageStorage.setValue("data:image/jpeg;base64,previous");
  const { container, findByRole, getByRole } = await renderSettings({ wallpaper: "custom" });
  await findByRole("button", { name: "Remove image" });
  const input = container.querySelector<HTMLInputElement>('input[type="file"]')!;

  fireEvent.change(input, { target: { files: [new File(["notes"], "notes.txt", { type: "text/plain" })] } });
  expect((await findByRole("alert")).textContent).toBe("Choose an image file.");
  expect(await customImageStorage.getValue()).toBe("data:image/jpeg;base64,previous");
  expect(encodeWallpaper).not.toHaveBeenCalled();

  vi.mocked(encodeWallpaper).mockResolvedValueOnce("data:image/jpeg;base64,next");
  fireEvent.change(input, { target: { files: [new File(["x"], "next.png", { type: "image/png" })] } });
  await waitFor(async () => expect(await customImageStorage.getValue()).toBe("data:image/jpeg;base64,next"));
  await waitFor(() => expect(document.querySelector('[role="alert"]')).toBeNull());

  fireEvent.click(getByRole("button", { name: "Remove image" }));
  await waitFor(async () => expect(await customImageStorage.getValue()).toBeNull());
});
