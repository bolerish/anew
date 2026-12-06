import { expect, test } from "vitest";

import {
  formatClock,
  formatDayLabel,
  formatMonthLabel,
  formatPeriodLabel,
  formatShortDate,
  groupByPeriod,
} from "./time";

const at = (year: number, month: number, day: number, hour = 12) => new Date(year, month - 1, day, hour).getTime();
const NOW = at(2026, 12, 6, 15);

test("today and yesterday have a group each, in their original order", () => {
  const items = [
    { id: "a", publishedAt: at(2026, 12, 6, 14) },
    { id: "b", publishedAt: at(2026, 12, 6, 1) },
    { id: "c", publishedAt: at(2026, 12, 5, 23) },
  ];
  const groups = groupByPeriod(items, NOW);
  expect(groups.map((group) => [group.kind, group.items.map((item) => item.id)])).toEqual([
    ["day", ["a", "b"]],
    ["day", ["c"]],
  ]);
});

test("the rest of the last week is one group, then months", () => {
  const items = [
    { id: "a", publishedAt: at(2026, 12, 4) },
    { id: "b", publishedAt: at(2026, 12, 1) },
    { id: "c", publishedAt: at(2026, 11, 20) },
    { id: "d", publishedAt: at(2026, 11, 2) },
    { id: "e", publishedAt: at(2026, 6, 19) },
    { id: "f", publishedAt: at(2025, 6, 19) },
  ];
  const groups = groupByPeriod(items, NOW);
  expect(groups.map((group) => [group.kind, group.items.map((item) => item.id)])).toEqual([
    ["week", ["a", "b"]],
    ["month", ["c", "d"]],
    ["month", ["e"]],
    ["month", ["f"]],
  ]);
  expect(new Set(groups.map((group) => group.key)).size).toBe(4);
});

test("the day a week ago is the first one that falls into a month", () => {
  const groups = groupByPeriod([{ publishedAt: at(2026, 11, 30) }, { publishedAt: at(2026, 11, 29) }], NOW);
  expect(groups.map((group) => group.kind)).toEqual(["week", "month"]);
});

test("each group has a heading", () => {
  const heading = (kind: "day" | "week" | "month", timestamp: number) =>
    formatPeriodLabel({ kind, timestamp }, NOW, "en", "Last 7 days");
  expect(heading("day", at(2026, 12, 6, 1))).toBe("Today");
  expect(heading("day", at(2026, 12, 5, 23))).toBe("Yesterday");
  expect(heading("week", at(2026, 12, 1))).toBe("Last 7 days");
  expect(heading("month", at(2026, 11, 1))).toBe("November");
});

test("a month shows its year only when it is not this year", () => {
  expect(formatMonthLabel(at(2026, 6, 1), NOW, "en")).toBe("June");
  expect(formatMonthLabel(at(2025, 6, 1), NOW, "en")).toBe("June 2025");
});

test("today and yesterday are named in the language", () => {
  expect(formatDayLabel(at(2026, 12, 5, 23), NOW, "ko")).toBe("어제");
});

test("a post under a week or month heading shows its day", () => {
  expect(formatShortDate(at(2026, 10, 14), "en")).toBe("Oct 14");
  expect(formatShortDate(at(2026, 10, 14), "ko")).toBe("10월 14일");
});

test("clock time follows the language", () => {
  expect(formatClock(at(2026, 12, 6, 15), "en")).toMatch(/3:00\s?PM/);
});
