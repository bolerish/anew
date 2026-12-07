import { preferenceStorage, sanitizePreferences } from "~shared/lib/preferences";

import { browser } from "#imports";

import { FeedLoadError } from "../api/load";
import { hasFeedAccess } from "../api/permission";
import { loadResolvedFeed, type ResolvedFeed } from "../api/resolve";
import type { ParsedItem } from "../lib/parse";
import { deriveSources, type FeedSource, type SourceSet } from "../lib/sources";
import { pruneReadState } from "./read";
import {
  changeFeedCache,
  changeSources,
  feedCacheStorage,
  sanitizeFeedCache,
  sanitizeSources,
  setFeedsDisabled,
  sourcesStorage,
} from "./store";
import type { FeedError, FeedItem, FeedState } from "./types";

/** Even the refresh button leaves a feed alone for this long after it was fetched. */
export const MIN_REFETCH_MS = 2 * 60 * 1000;
/** Pages that turned out not to be feeds are checked again rarely. */
export const NOT_A_FEED_STALE_MS = 24 * 60 * 60 * 1000;
export const MAX_ITEMS_PER_FEED = 30;
const CONCURRENCY = 4;

let running: Promise<void> | null = null;
/** Bookmarks that turned out not to be RSS and were switched off, until the page has told the reader. */
let notFeeds: string[] = [];

/** The titles of the bookmarks switched off since the last call, for one notice to the reader. */
export function takeNotFeeds(): string[] {
  const taken = notFeeds;
  notFeeds = [];
  return taken;
}

/**
 * Refresh feeds whose cache is stale, or all of them when forced.
 * A call made during a run waits for it and then runs again, so feeds added in the meantime are not missed.
 */
export function refreshFeeds(force = false): Promise<void> {
  if (running) return running.then(() => refreshFeeds(force));
  const current = run(force).finally(() => {
    running = null;
  });
  running = current.catch(() => {});
  return current;
}

/** The feeds the bookmark folders and the reader's settings currently describe. */
export async function readSources(): Promise<SourceSet> {
  const [tree, settings] = await Promise.all([browser.bookmarks.getTree(), sourcesStorage.getValue()]);
  const sanitized = sanitizeSources(settings);
  return deriveSources(tree, sanitized.folderIds ?? [], new Set(sanitized.disabled));
}

function isDue(state: FeedState | undefined, now: number, force: boolean, staleMs: number) {
  if (!state) return true;
  // Without access nothing is requested, so checking again is free, and it must pick up a grant at once.
  if (state.error === "permission") return true;
  const age = now - state.fetchedAt;
  if (force) return age > MIN_REFETCH_MS;
  return age > (state.error === "parse" || state.error === "tooLarge" ? NOT_A_FEED_STALE_MS : staleMs);
}

async function run(force: boolean) {
  const sources = await readSources();
  const cache = sanitizeFeedCache(await feedCacheStorage.getValue());
  const now = Date.now();
  const staleMs = sanitizePreferences(await preferenceStorage.getValue()).rssInterval * 60 * 1000;
  const queue = sources.feeds.filter((feed) => !feed.disabled && isDue(cache[feed.key], now, force, staleMs));
  const drain = async (): Promise<void> => {
    const feed = queue.shift();
    if (!feed) return;
    await refreshOne(feed);
    return drain();
  };
  await Promise.all(Array.from({ length: Math.min(CONCURRENCY, queue.length) }, drain));
  const active = new Set(sources.feeds.map((feed) => feed.key));
  await changeFeedCache((current) => Object.fromEntries(Object.entries(current).filter(([key]) => active.has(key))));
  await pruneReadState();
}

async function refreshOne(source: FeedSource) {
  const previous = sanitizeFeedCache(await feedCacheStorage.getValue())[source.key];
  let next: FeedState;
  try {
    const loaded = await load(previous?.feedUrl ?? source.url, source.url, previous);
    if (loaded.type === "unchanged" && previous) {
      next = { ...previous, fetchedAt: Date.now(), error: null };
    } else if (loaded.type === "feed") {
      next = {
        fetchedAt: Date.now(),
        error: null,
        feedUrl: loaded.feedUrl === source.url ? null : loaded.feedUrl,
        etag: loaded.etag,
        lastModified: loaded.lastModified,
        items: mergeItems(previous?.items ?? [], loaded.feed.items, Date.now()),
      };
    } else {
      throw new FeedLoadError("network");
    }
  } catch (error) {
    const kind: FeedError = error instanceof FeedLoadError ? error.kind : "network";
    const pending = error instanceof FeedLoadError && kind === "permission" ? error.feedUrl : undefined;
    next = {
      ...emptyState(previous),
      feedUrl: pending ?? previous?.feedUrl ?? null,
      fetchedAt: Date.now(),
      error: kind,
    };
  }
  await changeFeedCache((current) => ({ ...current, [source.key]: next }));
  // A page that is not RSS is switched off, so it is not asked again every day. Other errors may pass.
  if (next.error === "parse") {
    notFeeds.push(source.title);
    await changeSources((current) => setFeedsDisabled(current, [source.key], true));
  }
}

function emptyState(previous: FeedState | undefined): FeedState {
  return {
    fetchedAt: 0,
    error: null,
    feedUrl: previous?.feedUrl ?? null,
    etag: previous?.etag ?? null,
    lastModified: previous?.lastModified ?? null,
    items: previous?.items ?? [],
  };
}

/** Load a bookmark's feed, from the address it was last found at. */
async function load(
  address: string,
  original: string,
  previous: FeedState | undefined,
): Promise<Extract<ResolvedFeed, { type: "feed" | "unchanged" }>> {
  if (!(await hasFeedAccess([address]))) throw new FeedLoadError("permission");
  // Validators only apply to the address they came from.
  const validators =
    previous?.feedUrl === address || (!previous?.feedUrl && address === original) ? previous : undefined;
  const resolved = await loadResolvedFeed(address, validators);
  // The bookmark's own page waits for access to its feed. A feed found earlier that now lists others is not RSS.
  if (resolved.type === "noAccess") {
    throw new FeedLoadError(address === original ? "permission" : "parse", resolved.urls[0]);
  }
  if (resolved.type === "notAFeed") throw new FeedLoadError("parse");
  return resolved;
}

/** Newest items first. Items without a date keep the first time they were seen. */
export function mergeItems(previous: readonly FeedItem[], parsed: readonly ParsedItem[], now: number): FeedItem[] {
  const seen = new Map(previous.map((item) => [item.id, item.publishedAt]));
  const items = parsed.map((item) => ({ ...item, publishedAt: item.publishedAt ?? seen.get(item.id) ?? now }));
  return items.toSorted((a, b) => b.publishedAt - a.publishedAt).slice(0, MAX_ITEMS_PER_FEED);
}
