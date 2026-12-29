import { act } from "@testing-library/react";
import { vi } from "vitest";

/** Hide or show the tab, as when the user goes to another tab and comes back. Ends with the test. */
export function setTabHidden(hidden: boolean) {
  vi.spyOn(document, "hidden", "get").mockReturnValue(hidden);
  act(() => void document.dispatchEvent(new Event("visibilitychange")));
}
