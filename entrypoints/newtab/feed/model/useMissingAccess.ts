import { useEffect, useEffectEvent, useState } from "react";

import { browser } from "#imports";

import { hasFeedAccess, originPatterns, requestFeedAccess } from "../api/permission";
import type { FeedSource } from "../lib/sources";
import type { FeedCache } from "./types";

/** Sites of active feeds, including where their feeds were found, that this browser may not read yet. */
export function useMissingAccess(feeds: readonly FeedSource[], cache: FeedCache) {
  const [missing, setMissing] = useState<string[]>([]);
  const addresses = feeds
    .filter((feed) => !feed.disabled)
    .flatMap((feed) => [feed.url, cache[feed.key]?.feedUrl].filter((address) => address != null));
  const signature = originPatterns(addresses).join("\n");

  const check = useEffectEvent(async () => {
    const origins = signature ? signature.split("\n") : [];
    const results = await Promise.all(
      origins.map(async (origin) => ((await hasFeedAccess([origin.replace(/\/\*$/, "/")])) ? null : origin)),
    );
    setMissing(results.filter((origin) => origin !== null));
  });
  useEffect(() => {
    void check();
    const recheck = () => void check();
    const { onAdded, onRemoved } = browser.permissions;
    onAdded.addListener(recheck);
    onRemoved.addListener(recheck);
    return () => {
      onAdded.removeListener(recheck);
      onRemoved.removeListener(recheck);
    };
  }, [signature]);

  /** Must be called directly from a click: it opens the browser's permission prompt. */
  async function grant(): Promise<boolean> {
    const granted = await requestFeedAccess(missing.map((origin) => origin.replace(/\/\*$/, "/")));
    await check();
    return granted;
  }

  return { missing, grant };
}
