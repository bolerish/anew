import { fireEvent, render } from "@testing-library/react";
import { expect, test, vi } from "vitest";

import { useViewShortcuts } from "./viewShortcuts";

function Harness({ enabled = true, onChange }: { enabled?: boolean; onChange: (view: string) => void }) {
  useViewShortcuts(onChange, enabled);
  return (
    <>
      <input aria-label="field" />
      <button type="button">button</button>
    </>
  );
}

test("B opens the bookmarks and R opens the reader", () => {
  const onChange = vi.fn<(view: string) => void>();
  render(<Harness onChange={onChange} />);
  fireEvent.keyDown(window, { code: "KeyR", key: "r" });
  fireEvent.keyDown(window, { code: "KeyB", key: "b" });
  expect(onChange.mock.calls).toEqual([["feeds"], ["bookmarks"]]);
});

test("the keys are left alone while typing, with a modifier, or when switching is off", () => {
  const onChange = vi.fn<(view: string) => void>();
  const { getByLabelText, rerender } = render(<Harness onChange={onChange} />);
  fireEvent.keyDown(getByLabelText("field"), { code: "KeyR", key: "r" });
  fireEvent.keyDown(window, { code: "KeyR", key: "r", metaKey: true });
  fireEvent.keyDown(window, { code: "KeyR", key: "r", shiftKey: true });
  rerender(<Harness enabled={false} onChange={onChange} />);
  fireEvent.keyDown(window, { code: "KeyR", key: "r" });
  expect(onChange).not.toHaveBeenCalled();
});

test("a focused button keeps the shortcut, an open dialog blocks it", () => {
  const onChange = vi.fn<(view: string) => void>();
  const { getByRole } = render(<Harness onChange={onChange} />);
  fireEvent.keyDown(getByRole("button", { name: "button" }), { code: "KeyR", key: "r" });
  expect(onChange).toHaveBeenCalledTimes(1);
  const dialog = document.body.appendChild(document.createElement("div"));
  dialog.setAttribute("role", "dialog");
  fireEvent.keyDown(window, { code: "KeyR", key: "r" });
  expect(onChange).toHaveBeenCalledTimes(1);
  dialog.remove();
});
