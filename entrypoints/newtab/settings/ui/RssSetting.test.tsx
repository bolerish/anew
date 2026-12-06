import { fireEvent, render, waitFor } from "@testing-library/react";
import { expect, test, vi } from "vitest";
import { getMessages } from "~shared/i18n";
import { preferenceDefaults, preferenceStorage } from "~shared/lib/preferences";

import { RssSetting } from "./Preferences";

vi.mock("~shared/lib/preferences", async (importOriginal) => {
  const original = await importOriginal<typeof import("~shared/lib/preferences")>();
  return { ...original, useLanguage: () => getMessages("en") };
});

test("the RSS setting switches the reader off and chooses how often posts are fetched", async () => {
  await preferenceStorage.setValue({ ...preferenceDefaults, language: "en" });
  const { findByRole, getByRole, queryByRole } = render(<RssSetting />);

  expect((await findByRole("button", { name: "3h" })).getAttribute("aria-pressed")).toBe("true");
  fireEvent.click(getByRole("button", { name: "6h" }));
  await waitFor(async () => expect((await preferenceStorage.getValue()).rssInterval).toBe(360));
  expect(getByRole("button", { name: "6h" }).getAttribute("aria-pressed")).toBe("true");
  expect(getByRole("button", { name: "30m" })).toBeTruthy();

  expect(getByRole("switch", { name: "Autoplay GIFs" }).getAttribute("aria-checked")).toBe("false");
  fireEvent.click(getByRole("switch", { name: "Autoplay GIFs" }));
  await waitFor(async () => expect((await preferenceStorage.getValue()).rssGifAutoplay).toBe(true));

  fireEvent.click(getByRole("switch", { name: "RSS" }));
  await waitFor(async () => expect((await preferenceStorage.getValue()).rssEnabled).toBe(false));
  await waitFor(() => expect(queryByRole("button", { name: "6h" })).toBeNull());
  expect(queryByRole("switch", { name: "Autoplay GIFs" })).toBeNull();
});
