import { fireEvent, render } from "@testing-library/react";
import { expect, test } from "vitest";

import { ItemIcon } from "./ItemIcon";

test("an icon that fails to load shows the first letter, and a new icon is tried again", () => {
  const view = render(<ItemIcon icon="https://a.example.com/icon.png" label="alpha" />);
  const image = view.container.querySelector("img");
  if (!image) throw new Error("Expected the icon image");
  fireEvent.error(image);
  expect(view.container.querySelector("img")).toBeNull();
  expect(view.container.textContent).toBe("A");

  view.rerender(<ItemIcon icon="https://b.example.com/icon.png" label="alpha" />);
  expect(view.container.querySelector("img")?.getAttribute("src")).toBe("https://b.example.com/icon.png");
});
