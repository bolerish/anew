import { moveItem } from "~newtab/bookmark/api/move";
import { deleteItem } from "~newtab/bookmark/api/update";
import { notifyError } from "~shared/lib/notify-error";

import type { FeedSource } from "../lib/sources";
import { changeSources, setFeedDisabled } from "./store";

const bookmarkOf = (feed: FeedSource) => ({
  id: feed.bookmarkId,
  parentId: feed.groupId,
  title: feed.title,
  url: feed.url,
});

/** Stop following an RSS by deleting its bookmark. */
export function unfollowFeed(feed: FeedSource): Promise<void> {
  return deleteItem(bookmarkOf(feed)).catch(notifyError);
}

/** Move the bookmark of an RSS into another folder. */
export function moveFeed(feed: FeedSource, groupId: string): Promise<void> {
  return moveItem(bookmarkOf(feed), { parentId: groupId }).catch(notifyError);
}

/** Switch an RSS off and keep its bookmark. */
export function hideFeed(key: string): Promise<boolean> {
  return changeSources((current) => setFeedDisabled(current, key, true));
}
