import type { FeedCache, FeedItem } from "../model/types";
import type { FeedSource } from "./sources";

export type TimelineItem = FeedItem & { feed: FeedSource };

/** Merge cached items of active feeds into one newest-first timeline, optionally limited to one group. */
export function selectTimeline(feeds: readonly FeedSource[], cache: FeedCache, groupId: string | null): TimelineItem[] {
  const items: TimelineItem[] = [];
  for (const feed of feeds) {
    if (feed.disabled || (groupId !== null && feed.groupId !== groupId)) continue;
    for (const item of cache[feed.key]?.items ?? []) items.push({ ...item, feed });
  }
  return items.toSorted((a, b) => b.publishedAt - a.publishedAt);
}
