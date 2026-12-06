import { fireEvent, render, waitFor } from "@testing-library/react";
import { expect, test, vi } from "vitest";
import { getMessages } from "~shared/i18n";

import { AddFeedForm } from "./AddFeedForm";

vi.mock("~shared/lib/preferences", () => ({ useLanguage: () => getMessages("en") }));

test("the folder an RSS is added to is chosen from a select when there are several", async () => {
  const folders = [
    { id: "20", title: "RSS" },
    { id: "30", title: "Dev" },
  ];
  const { getByRole, findByRole } = render(<AddFeedForm folders={folders} onClose={() => {}} />);

  const trigger = getByRole("combobox", { name: "Add to folder" });
  expect(trigger.textContent).toContain("RSS");
  fireEvent.click(trigger);
  const option = await findByRole("option", { name: "Dev" });
  fireEvent.pointerDown(option);
  fireEvent.mouseDown(option);
  fireEvent.pointerUp(option);
  fireEvent.mouseUp(option);
  fireEvent.click(option);

  await waitFor(() => expect(getByRole("combobox", { name: "Add to folder" }).textContent).toContain("Dev"));
});

test("with one folder there is nothing to choose", () => {
  const { queryByRole } = render(<AddFeedForm folders={[{ id: "20", title: "RSS" }]} onClose={() => {}} />);

  expect(queryByRole("combobox", { name: "Add to folder" })).toBeNull();
});
