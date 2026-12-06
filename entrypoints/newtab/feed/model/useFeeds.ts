import { toast } from "@bolerish/ui/toast";
import { useEffect, useMemo, useRef, useState } from "react";
import { useTree } from "~newtab/bookmark/model/useTree";
import { useStorageValue } from "~shared/hooks/useStorageValue";
import { useLanguage } from "~shared/lib/preferences";

import { deriveSources, findFolderIdByName } from "../lib/sources";
import { refreshFeeds, takeNotFeeds } from "./refresh";
import {
  changeSources,
  feedCacheStorage,
  getInitialFeedCache,
  getInitialSources,
  sanitizeFeedCache,
  sanitizeSources,
  sourcesStorage,
} from "./store";
import { useMissingAccess } from "./useMissingAccess";

/** Folder suggested the first time the RSS page is opened. */
const SUGGESTED_FOLDER = "RSS";

/** The feeds in the chosen bookmark folders, their cached items, and the state of loading them. */
export function useFeeds() {
  const { bookmarkTree } = useTree();
  const storedSources = useStorageValue(sourcesStorage, getInitialSources);
  const storedCache = useStorageValue(feedCacheStorage, getInitialFeedCache);
  const settings = useMemo(() => sanitizeSources(storedSources), [storedSources]);
  const cache = useMemo(() => sanitizeFeedCache(storedCache), [storedCache]);
  const sources = useMemo(
    () => deriveSources(bookmarkTree, settings.folderIds ?? [], new Set(settings.disabled)),
    [bookmarkTree, settings],
  );
  const access = useMissingAccess(sources.feeds, cache);
  const [refreshing, setRefreshing] = useState(false);
  // Read when a refresh ends, so the refresh itself does not depend on the language.
  const feedCopy = useLanguage().feed;
  const copy = useRef(feedCopy);
  useEffect(() => {
    copy.current = feedCopy;
  }, [feedCopy]);
  const feeds = useRef(sources.feeds);
  useEffect(() => {
    feeds.current = sources.feeds;
  }, [sources.feeds]);

  /** Resolves to how many active feeds could not be reached. Waiting for access is not counted. */
  async function refresh(force: boolean): Promise<number> {
    const counted = feeds.current;
    setRefreshing(true);
    try {
      await refreshFeeds(force);
      const off = takeNotFeeds();
      if (off.length > 0) toast.add({ id: "feed-not-feeds", title: copy.current.notFeedsOff(off.length) });
    } catch (error) {
      console.error("[feed] Could not refresh feeds", error);
    } finally {
      setRefreshing(false);
    }
    const saved = sanitizeFeedCache(await feedCacheStorage.getValue());
    return counted.filter((feed) => !feed.disabled && saved[feed.key]?.error === "network").length;
  }
  const signature = sources.feeds.map((feed) => `${feed.key}:${feed.disabled}`).join("\n");
  // Also when the set of sites still waiting for access changes: a grant should load those feeds right away.
  const missingSignature = access.missing.join("\n");
  useEffect(() => {
    void refresh(false);
  }, [signature, missingSignature]);

  // First time: suggest a folder called RSS when there is one. After that the reader's choice is kept.
  const hasTree = bookmarkTree.length > 0;
  useEffect(() => {
    if (!hasTree || settings.folderIds !== null) return;
    const suggested = findFolderIdByName(bookmarkTree, SUGGESTED_FOLDER);
    void changeSources((current) =>
      current.folderIds === null ? { ...current, folderIds: suggested ? [suggested] : [] } : current,
    );
  }, [hasTree, bookmarkTree, settings.folderIds]);

  return { bookmarkTree, settings, sources, cache, refreshing, refresh, access };
}
