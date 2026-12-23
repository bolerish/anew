import { toast } from "@bolerish/ui/toast";
import { fireEvent, render, waitFor } from "@testing-library/react";
import { beforeEach, expect, test, vi } from "vitest";
import { getMessages } from "~shared/i18n";
import { themeStorage } from "~shared/lib/theme";

import { browser } from "#imports";

import { BackupSetting } from "./BackupSetting";

vi.mock("@bolerish/ui/toast", () => ({ toast: { add: vi.fn<(options: unknown) => void>() } }));
vi.mock("~shared/lib/preferences", async (importOriginal) => {
  const original = await importOriginal<typeof import("~shared/lib/preferences")>();
  return { ...original, useLanguage: () => getMessages("en") };
});

// The fake browser has no bookmarks; a browser always has a tree, if only an empty one.
beforeEach(() => {
  vi.spyOn(browser.bookmarks, "getTree").mockResolvedValue([{ id: "0", title: "", children: [] }] as never);
});

test("choosing a settings file applies it, and choosing the same file again still works", async () => {
  const { getByLabelText } = render(<BackupSetting />);
  const input = getByLabelText("Import settings") as HTMLInputElement;
  const backup = JSON.stringify({ format: "anew-settings", version: 1, settings: { theme: "dark" } });

  fireEvent.change(input, { target: { files: [new File([backup], "anew-settings.json")] } });
  await waitFor(async () => expect(await themeStorage.getValue()).toBe("dark"));

  await themeStorage.setValue("light");
  fireEvent.change(input, { target: { files: [new File([backup], "anew-settings.json")] } });
  await waitFor(async () => expect(await themeStorage.getValue()).toBe("dark"));
});

test("exporting saves a json file named by the day", async () => {
  vi.stubGlobal(
    "URL",
    class extends URL {
      static override createObjectURL = vi.fn<() => string>(() => "blob:anew");
      static override revokeObjectURL = vi.fn<(url: string) => void>();
    },
  );
  const click = vi.spyOn(HTMLAnchorElement.prototype, "click").mockImplementation(function (this: HTMLAnchorElement) {
    expect(this.download).toMatch(/^anew-settings-\d{4}-\d{2}-\d{2}\.json$/);
  });
  const { getByRole } = render(<BackupSetting />);
  fireEvent.click(getByRole("button", { name: "Export settings" }));
  await waitFor(() => expect(click).toHaveBeenCalledOnce());
});

test("the message after an import is in the language the file set", async () => {
  const { getByLabelText } = render(<BackupSetting />);
  const backup = JSON.stringify({ format: "anew-settings", version: 1, settings: { preferences: { language: "ko" } } });
  fireEvent.change(getByLabelText("Import settings"), {
    target: { files: [new File([backup], "anew-settings.json")] },
  });
  await waitFor(() => expect(toast.add).toHaveBeenCalledWith(expect.objectContaining({ title: "설정을 가져왔어요." })));
});
