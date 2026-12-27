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
import type { FeedCache, FeedError, FeedItem, FeedState } from "./types";

/** Even the refresh button leaves a feed alone for this long after it was fetched. */
export const MIN_REFETCH_MS = 2 * 60 * 1000;
/** Pages that turned out not to be feeds are checked again rarely. */
export const NOT_A_FEED_STALE_MS = 24 * 60 * 60 * 1000;
export const MAX_ITEMS_PER_FEED = 30;
const CONCURRENCY = 4;
/** Results are saved together, this long apart: every save makes each open page read and show all the posts again. */
const SAVE_INTERVAL_MS = 1000;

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
  const results = collectResults(cache);
  const drain = async (): Promise<void> => {
    const feed = queue.shift();
    if (!feed) return;
    results.add(feed, await refreshOne(feed, cache[feed.key]));
    return drain();
  };
  try {
    await Promise.all(Array.from({ length: Math.min(CONCURRENCY, queue.length) }, drain));
  } finally {
    await results.finish();
  }
  await forgetRemovedFeeds();
  await pruneReadState();
}

/** Drop the saved posts of feeds that are gone by the end of the run, which may be later than it started. */
async function forgetRemovedFeeds() {
  const { feeds } = await readSources();
  const active = new Set(feeds.map((feed) => feed.key));
  const saved = sanitizeFeedCache(await feedCacheStorage.getValue());
  if (Object.keys(saved).every((key) => active.has(key))) return;
  await changeFeedCache((current) => Object.fromEntries(Object.entries(current).filter(([key]) => active.has(key))));
}

type Result = { source: FeedSource; state: FeedState };

/**
 * Saves the results of one run in batches: the first at once, so a first load shows posts early, and then
 * whatever arrived since the last save. `finish` saves the rest and leaves no timer behind.
 */
function collectResults(before: FeedCache) {
  let waiting: Result[] = [];
  let timer: ReturnType<typeof setTimeout> | undefined;
  let saving: Promise<void> | null = null;
  let delay = 0;
  let finished = false;

  function schedule() {
    if (finished || saving || timer !== undefined || waiting.length === 0) return;
    timer = setTimeout(() => {
      timer = undefined;
      saving = save().finally(() => {
        saving = null;
        schedule();
      });
    }, delay);
    delay = SAVE_INTERVAL_MS;
  }
  async function save() {
    const batch = waiting;
    waiting = [];
    if (batch.length > 0) await saveResults(batch, before);
  }

  return {
    add(source: FeedSource, state: FeedState) {
      waiting.push({ source, state });
      schedule();
    },
    async finish() {
      finished = true;
      clearTimeout(timer);
      await saving;
      await save();
    },
  };
}

async function saveResults(batch: readonly Result[], before: FeedCache) {
  const saved = await changeFeedCache((current) => mergeResults(current, batch, before));
  // Storage may be nearly full. Saved on their own, one after another, the results that still fit are kept.
  if (!saved && batch.length > 1) {
    await Promise.all(batch.map((result) => changeFeedCache((current) => mergeResults(current, [result], before))));
  }
  // A page that is not RSS is switched off, so it is not asked again every day. Other errors may pass.
  const off = batch.filter(({ state }) => state.error === "parse");
  if (off.length === 0) return;
  notFeeds.push(...off.map(({ source }) => source.title));
  const keys = off.map(({ source }) => source.key);
  await changeSources((current) => setFeedsDisabled(current, keys, true));
}

/** Add results to the cache, which may have been changed, by this page or another tab, since the run read it. */
function mergeResults(current: FeedCache, batch: readonly Result[], before: FeedCache): FeedCache {
  const next = { ...current };
  for (const { source, state } of batch) {
    const previous = before[source.key];
    const saved = current[source.key];
    const savedElsewhere = saved !== undefined && saved.fetchedAt !== previous?.fetchedAt;
    if (savedElsewhere && !isNewer(state, saved, previous)) continue;
    next[source.key] = state;
  }
  return next;
}

/** Whether a result is worth more than what another tab saved for the same feed in the meantime. */
function isNewer(state: FeedState, saved: FeedState, previous: FeedState | undefined): boolean {
  // An error or an unchanged feed only repeats the posts the run started with.
  const isDownloaded = state.error === null && state.items !== previous?.items;
  if (saved.error === null && !isDownloaded) return false;
  if (saved.error !== null && state.error === null) return true;
  return state.fetchedAt > saved.fetchedAt;
}

async function refreshOne(source: FeedSource, previous: FeedState | undefined): Promise<FeedState> {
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
      fetchedAt: Date.now(),
      error: kind,
      feedUrl: pending ?? previous?.feedUrl ?? null,
      etag: previous?.etag ?? null,
      lastModified: previous?.lastModified ?? null,
      items: previous?.items ?? [],
    };
  }
  return next;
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
