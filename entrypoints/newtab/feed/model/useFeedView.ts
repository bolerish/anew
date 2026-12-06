import { useState } from "react";

import { isRead, type ReadState } from "../lib/read";
import type { SourceSet } from "../lib/sources";
import { selectTimeline, type TimelineItem } from "../lib/timeline";
import type { FeedCache } from "./types";

export const ALL_VIEW = "all";

const postKey = (item: TimelineItem) => `${item.feed.key}\u0000${item.id}`;

export type FeedView = ReturnType<typeof useFeedView>;

/**
 * The posts the RSS page lists: the folder in view, the unread filter, and the posts picked with the checkboxes.
 * Picks are let go whenever the folder or the filter changes.
 */
export function useFeedView(sources: SourceSet, cache: FeedCache, read: ReadState) {
  const [view, setView] = useState(ALL_VIEW);
  const [unreadOnly, setUnreadOnly] = useState(false);
  const [picked, setPicked] = useState<ReadonlySet<string>>(new Set());
  const isUnread = (item: TimelineItem) => !isRead(read, item.feed.key, item.id);
  const allPosts = selectTimeline(sources.feeds, cache, null);
  const activeGroup = sources.groups.some((group) => group.id === view) ? view : null;
  const inView = activeGroup ? selectTimeline(sources.feeds, cache, activeGroup) : allPosts;
  const unreadInView = inView.filter(isUnread);
  const items = unreadOnly ? unreadInView : inView;
  const unread = {
    all: allPosts.filter(isUnread).length,
    byGroup: new Map(
      sources.groups.map((group) => [group.id, selectTimeline(sources.feeds, cache, group.id).filter(isUnread).length]),
    ),
  };

  return {
    allPosts,
    items,
    unread,
    view: activeGroup ?? ALL_VIEW,
    unreadOnly,
    /** Nothing in view is unread, so there is nothing to filter to. */
    noUnread: !unreadOnly && unreadInView.length === 0,
    /** The filter hides every post in view, because all of them are read. */
    allRead: unreadOnly && inView.length > 0,
    /** A pick of a post that is no longer listed does not count. */
    chosen: items.filter((item) => picked.has(postKey(item))),
    isUnread,
    isPicked: (item: TimelineItem) => picked.has(postKey(item)),
    changeView(next: string) {
      setView(next);
      setPicked(new Set());
    },
    changeUnreadOnly(next: boolean) {
      setUnreadOnly(next);
      setPicked(new Set());
    },
    pick(item: TimelineItem, isPicked: boolean) {
      setPicked((current) => {
        const next = new Set(current);
        if (isPicked) next.add(postKey(item));
        else next.delete(postKey(item));
        return next;
      });
    },
    pickAll(all: boolean) {
      setPicked(all ? new Set(items.map(postKey)) : new Set());
    },
    clearPicks() {
      setPicked(new Set());
    },
  };
}
