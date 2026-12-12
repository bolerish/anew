import { afterEach, expect, test } from "vitest";

import { pickPhotoOfTheDay } from "./photo-of-the-day";

const originalTimeZone = process.env.TZ;
afterEach(() => {
  process.env.TZ = originalTimeZone;
});

test("each day takes the next photo and starts over when the list runs out", () => {
  const photos = ["a", "b", "c"];
  const picks: (string | null)[] = [];
  for (let date = 1; date <= 7; date++) picks.push(pickPhotoOfTheDay(photos, new Date(2026, 11, date, 12)));

  expect(new Set(picks)).toEqual(new Set(photos));
  expect(picks.slice(3, 6)).toEqual(picks.slice(0, 3));
  expect(picks[6]).toBe(picks[0]);
});

test("a list shorter than the days, or with one photo, always has a photo", () => {
  expect(pickPhotoOfTheDay(["only"], new Date(2026, 11, 12))).toBe("only");
  expect(pickPhotoOfTheDay(["a", "b"], new Date(2099, 0, 1))).not.toBeNull();
});

test("an empty list has no photo", () => {
  expect(pickPhotoOfTheDay([], new Date(2026, 11, 12))).toBeNull();
});

test("the photo changes at local midnight, not at midnight UTC", () => {
  // In Seoul, 00:30 and 23:30 on one day fall on two different UTC dates.
  process.env.TZ = "Asia/Seoul";
  const photos = ["a", "b", "c", "d", "e", "f", "g"];
  const morning = pickPhotoOfTheDay(photos, new Date(2026, 11, 12, 0, 30));
  const night = pickPhotoOfTheDay(photos, new Date(2026, 11, 12, 23, 30));
  const nextMorning = pickPhotoOfTheDay(photos, new Date(2026, 11, 13, 0, 0));

  expect(new Date(2026, 11, 12, 0, 30).getUTCDate()).toBe(11);
  expect(night).toBe(morning);
  expect(nextMorning).not.toBe(night);
});
