import { moveItem } from "~newtab/bookmark/api/move";
import { deleteItem } from "~newtab/bookmark/api/update";
import { notifyError } from "~shared/lib/notify-error";

import { toBookmark, type FeedSource } from "../lib/sources";
import { changeFeedCache, changeSources, setFeedsDisabled } from "./store";

/** Switch RSS on or off. One that was found not to be RSS is checked again at once, not after a day. */
export function showFeeds(keys: readonly string[], shown: boolean) {
  void changeSources((current) => setFeedsDisabled(current, keys, !shown));
  if (!shown) return;
  const again = new Set(keys);
  void changeFeedCache((current) =>
    Object.fromEntries(Object.entries(current).filter(([key, state]) => !(again.has(key) && state.error === "parse"))),
  );
}

/** Delete the bookmarks of the RSS. */
export function removeFeeds(feeds: readonly FeedSource[]) {
  for (const feed of feeds) void deleteItem(toBookmark(feed)).catch(notifyError);
}

/** Move the bookmarks of the RSS into a folder. Resolves when the browser has moved them all. */
export async function moveFeeds(feeds: readonly FeedSource[], targetId: string): Promise<void> {
  await Promise.all(feeds.map((feed) => moveItem(toBookmark(feed), { parentId: targetId }).catch(notifyError)));
}
