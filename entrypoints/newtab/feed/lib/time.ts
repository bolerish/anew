const DAY = 24 * 60 * 60 * 1000;

/** Posts from the last week share one group, apart from today and yesterday, which have their own. */
const RECENT_DAYS = 7;

/** Today and yesterday are days, the rest of the week is one group, and anything older is a month. */
export type PeriodGroup<T> = { key: string; kind: "day" | "week" | "month"; timestamp: number; items: T[] };

function startOfDay(timestamp: number): number {
  const date = new Date(timestamp);
  return new Date(date.getFullYear(), date.getMonth(), date.getDate()).getTime();
}

function startOfMonth(timestamp: number): number {
  const date = new Date(timestamp);
  return new Date(date.getFullYear(), date.getMonth(), 1).getTime();
}

/** Split newest-first items into today, yesterday, the rest of the last week, and then months, keeping their order. */
export function groupByPeriod<T extends { publishedAt: number }>(items: readonly T[], now: number): PeriodGroup<T>[] {
  const today = startOfDay(now);
  const periodOf = (item: T) => {
    const day = startOfDay(item.publishedAt);
    const age = Math.round((today - day) / DAY);
    if (age <= 1) return { kind: "day" as const, timestamp: day };
    if (age < RECENT_DAYS) return { kind: "week" as const, timestamp: today - (RECENT_DAYS - 1) * DAY };
    return { kind: "month" as const, timestamp: startOfMonth(day) };
  };
  // A map keeps the order in which each period first appears, which is newest first.
  const periods = Map.groupBy(items, (item) => {
    const { kind, timestamp } = periodOf(item);
    return `${kind}:${timestamp}`;
  });
  return Array.from(periods, ([key, list]) => ({ key, ...periodOf(list[0]), items: list }));
}

/** "June" for this year's months, "June 2025" for earlier ones. */
export function formatMonthLabel(timestamp: number, now: number, language: string): string {
  const sameYear = new Date(timestamp).getFullYear() === new Date(now).getFullYear();
  return new Intl.DateTimeFormat(language, { year: sameYear ? undefined : "numeric", month: "long" }).format(timestamp);
}

/** The heading of a group. The caller names the week, since that wording belongs to the page's language catalog. */
export function formatPeriodLabel(
  group: Pick<PeriodGroup<unknown>, "kind" | "timestamp">,
  now: number,
  language: string,
  weekLabel: string,
) {
  if (group.kind === "week") return weekLabel;
  return group.kind === "day"
    ? formatDayLabel(group.timestamp, now, language)
    : formatMonthLabel(group.timestamp, now, language);
}

/** "Today" or "Yesterday". */
export function formatDayLabel(timestamp: number, now: number, language: string): string {
  const days = Math.max(Math.round((startOfDay(now) - startOfDay(timestamp)) / DAY), 0);
  const relative = new Intl.RelativeTimeFormat(language, { numeric: "auto" }).format(-days, "day");
  return relative.charAt(0).toLocaleUpperCase(language) + relative.slice(1);
}

/** "Oct 14": the day of a post under a week or month heading. */
export function formatShortDate(timestamp: number, language: string): string {
  return new Intl.DateTimeFormat(language, { month: "short", day: "numeric" }).format(timestamp);
}

export function formatClock(timestamp: number, language: string): string {
  return new Intl.DateTimeFormat(language, { timeStyle: "short" }).format(timestamp);
}
