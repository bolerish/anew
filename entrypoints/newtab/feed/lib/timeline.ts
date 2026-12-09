import type { FeedCache, FeedItem } from "../model/types";
import { normalizeFeedUrl, type FeedSource } from "./sources";

export type TimelineItem = FeedItem & { feed: FeedSource };

/** The same post address regardless of fragment or trailing slash; an address that does not parse stands for itself. */
function postAddress(url: string): string {
  try {
    return normalizeFeedUrl(url);
  } catch {
    return url;
  }
}

/**
 * Merge cached items of active feeds into one newest-first timeline, optionally limited to one group.
 * Two bookmarks can lead to the same RSS, and two RSS can carry the same post. A post is kept once, from the first
 * feed that lists it, whichever group is in view, so reading it in one place reads it everywhere.
 * Posts of one feed are never merged with each other: some feeds link every post to the same page.
 */
export function selectTimeline(feeds: readonly FeedSource[], cache: FeedCache, groupId: string | null): TimelineItem[] {
  const items: TimelineItem[] = [];
  const owners = new Map<string, string>();
  for (const feed of feeds) {
    if (feed.disabled) continue;
    for (const item of cache[feed.key]?.items ?? []) {
      const address = postAddress(item.url);
      const owner = owners.get(address) ?? feed.key;
      owners.set(address, owner);
      if (owner !== feed.key) continue;
      if (groupId === null || feed.groupId === groupId) items.push({ ...item, feed });
    }
  }
  return items.toSorted((a, b) => b.publishedAt - a.publishedAt);
}
