import { Toaster, toast } from "@bolerish/ui/toast";
import { act, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, expect, test, vi } from "vitest";
import { feedbackMessages } from "~shared/i18n/feedback";
import { preferenceDefaults, preferenceStorage } from "~shared/lib/preferences";

import { REVIEW_DELAY_MS, REVIEW_URL } from "./review";
import { useReviewRequest } from "./useReviewRequest";

const copy = feedbackMessages.en;
const DAY_MS = 24 * 60 * 60 * 1000;
const FIRST_OPEN = Date.UTC(2026, 11, 12);

function Page({ announced }: { announced: boolean }) {
  useReviewRequest(announced);
  return <Toaster />;
}

/** Open a new tab at `now`, let its claim settle, then close it. Returns whether it asked for a review. */
async function openNewTab(now: number, { announced = false } = {}) {
  vi.spyOn(Date, "now").mockReturnValue(now);
  const page = render(<Page announced={announced} />);
  // Storage and the write lock settle in microtasks, all of which run before the next task.
  await act(() => new Promise((resolve) => setTimeout(resolve, 0)));
  const asked = screen.queryByText(copy.reviewTitle) !== null;
  act(() => toast.close());
  page.unmount();
  return asked;
}

beforeEach(async () => {
  await preferenceStorage.setValue({ ...preferenceDefaults, language: "en" });
});

afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllEnvs();
});

test("the first open starts the clock and asks nothing", async () => {
  expect(await openNewTab(FIRST_OPEN)).toBe(false);
  expect(await openNewTab(FIRST_OPEN + REVIEW_DELAY_MS - 1)).toBe(false);
  expect(await openNewTab(FIRST_OPEN + REVIEW_DELAY_MS)).toBe(true);
});

test("asks once after three days and never again, even when ignored", async () => {
  await openNewTab(FIRST_OPEN);

  expect(await openNewTab(FIRST_OPEN + 3 * DAY_MS)).toBe(true);
  expect(await openNewTab(FIRST_OPEN + 4 * DAY_MS)).toBe(false);
  expect(await openNewTab(FIRST_OPEN + 30 * DAY_MS)).toBe(false);
});

test("an open that shows the update announcement waits, and a later open asks", async () => {
  await openNewTab(FIRST_OPEN);

  expect(await openNewTab(FIRST_OPEN + 3 * DAY_MS, { announced: true })).toBe(false);
  expect(await openNewTab(FIRST_OPEN + 3 * DAY_MS + 1)).toBe(true);
});

test("a build for another browser never asks", async () => {
  // A Firefox build compiles CHROME to false; here the variable is a string, so unset it instead.
  vi.stubEnv("CHROME", undefined);
  await openNewTab(FIRST_OPEN);

  expect(await openNewTab(FIRST_OPEN + 3 * DAY_MS)).toBe(false);
});

test("the request stays until closed, and its action opens the reviews page and closes it", async () => {
  await openNewTab(FIRST_OPEN);
  const open = vi.spyOn(window, "open").mockReturnValue(null);
  vi.spyOn(Date, "now").mockReturnValue(FIRST_OPEN + 3 * DAY_MS);
  vi.useFakeTimers({ shouldAdvanceTime: true });
  render(<Page announced={false} />);
  const action = await screen.findByRole("button", { name: copy.reviewAction });

  // Well past the five seconds after which a toast closes by itself.
  act(() => vi.advanceTimersByTime(60_000));
  expect(screen.getByText(copy.reviewTitle)).toBeTruthy();

  fireEvent.click(action);

  expect(open).toHaveBeenCalledWith(REVIEW_URL, "_blank", "noopener");
  await vi.waitFor(() => expect(screen.queryByText(copy.reviewTitle)).toBeNull());
});
