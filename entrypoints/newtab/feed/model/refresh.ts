import { preferenceStorage, sanitizePreferences } from "~shared/lib/preferences";

import { browser } from "#imports";

import { FeedLoadError, type ServerState } from "../api/load";
import { hasFeedAccess } from "../api/permission";
import { loadResolvedFeed, type ResolvedFeed } from "../api/resolve";
import type { ParsedItem } from "../lib/parse";
import { deriveSources, type FeedSource, type SourceSet } from "../lib/sources";
import { loadInQueue } from "./loadQueue";
import { pruneReadState } from "./read";
import { refreshInTurn } from "./refreshTurn";
import {
  changeFeedCache,
  changeSources,
  feedCacheStorage,
  leftResultsStorage,
  sanitizeFeedCache,
  sanitizeLeftResults,
  sanitizeSources,
  setFeedsDisabled,
  sourcesStorage,
} from "./store";
import type { FeedCache, FeedError, FeedItem, FeedResult, FeedState } from "./types";

/** Even the refresh button leaves a feed alone for this long after it was fetched. */
export const MIN_REFETCH_MS = 2 * 60 * 1000;
/** Pages that turned out not to be feeds are checked again rarely. */
export const NOT_A_FEED_STALE_MS = 24 * 60 * 60 * 1000;
export const MAX_ITEMS_PER_FEED = 30;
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
 * A call made during a run, here or in another tab, waits for it and then runs again, so feeds added in the meantime
 * are not missed.
 */
export function refreshFeeds(force = false): Promise<void> {
  if (running) return running.then(() => refreshFeeds(force));
  const askedAt = Date.now();
  const current = refreshInTurn(() => run(force, askedAt)).finally(() => {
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

async function run(force: boolean, askedAt: number) {
  await saveLeftResults();
  const sources = await readSources();
  const cache = sanitizeFeedCache(await feedCacheStorage.getValue());
  // Another tab may have switched these off while this one waited. The reader may be looking at this one.
  const offElsewhere = sources.feeds.filter(({ key, disabled }) => {
    const state = cache[key];
    return disabled && state?.error === "parse" && state.fetchedAt >= askedAt;
  });
  notFeeds.push(...offElsewhere.map((feed) => feed.title));
  const now = Date.now();
  const staleMs = sanitizePreferences(await preferenceStorage.getValue()).rssInterval * 60 * 1000;
  const queue = sources.feeds.filter((feed) => !feed.disabled && isDue(cache[feed.key], now, force, staleMs));
  const results = collectResults(cache);
  const hostOf = (feed: FeedSource) => new URL(addressOf(feed, cache[feed.key])).host;
  try {
    await loadInQueue(queue, hostOf, async (feed, onServerState) => {
      results.add({ key: feed.key, title: feed.title, state: await refreshOne(feed, cache[feed.key], onServerState) });
    });
  } finally {
    await results.finish();
  }
  await forgetRemovedFeeds();
  await pruneReadState();
}

/** Drop the saved posts of feeds that are gone by the end of the run, which may be later than it started. */
async function forgetRemovedFeeds() {
  // The cache is read before the bookmarks, so a feed another tab adds in between is never taken for a removed one.
  const saved = sanitizeFeedCache(await feedCacheStorage.getValue());
  const { feeds } = await readSources();
  const active = new Set(feeds.map((feed) => feed.key));
  const removed = new Set(Object.keys(saved).filter((key) => !active.has(key)));
  if (removed.size === 0) return;
  await changeFeedCache((current) => Object.fromEntries(Object.entries(current).filter(([key]) => !removed.has(key))));
}

/** Results that a closed page had not saved yet. The next run saves them. */
async function saveLeftResults() {
  const left = sanitizeLeftResults(await leftResultsStorage.getValue());
  if (!left) return;
  await saveResults(left.results, left.before);
  await leftResultsStorage.removeValue();
}

/**
 * Saves the results of one run in batches: the first at once, so a first load shows posts early, and then
 * whatever arrived since the last save. `finish` saves the rest and leaves no timer behind.
 */
function collectResults(before: FeedCache) {
  let waiting: FeedResult[] = [];
  let beingSaved: FeedResult[] = [];
  let left = false;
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
    beingSaved = waiting;
    waiting = [];
    if (beingSaved.length > 0) await saveResults(beingSaved, before);
    beingSaved = [];
  }
  // A page that closes has no time to lock, read and write the cache. One write to a place of its own does arrive.
  function leaveResults() {
    const results = [...beingSaved, ...waiting];
    if (results.length === 0) return;
    left = true;
    const changed = results.flatMap(({ key }) => (before[key] ? [[key, before[key]]] : []));
    void leftResultsStorage.setValue({ results, before: Object.fromEntries(changed) }).catch(() => {});
  }
  window.addEventListener("pagehide", leaveResults);

  return {
    add(result: FeedResult) {
      waiting.push(result);
      schedule();
    },
    async finish() {
      finished = true;
      clearTimeout(timer);
      await saving;
      await save();
      window.removeEventListener("pagehide", leaveResults);
      // The page was only put aside, and has now saved everything itself.
      if (left) await leftResultsStorage.removeValue();
    },
  };
}

async function saveResults(batch: readonly FeedResult[], before: FeedCache) {
  let merged: FeedCache = {};
  const saved = await changeFeedCache((current) => (merged = mergeResults(current, batch, before)));
  // Storage may be nearly full. Saved on their own, one after another, the results that still fit are kept.
  if (!saved && batch.length > 1) {
    await Promise.all(batch.map((result) => changeFeedCache((current) => mergeResults(current, [result], before))));
  }
  // A page that is not RSS is switched off, so it is not asked again every day. Other errors may pass,
  // and so may this one when another tab has just read the feed.
  const off = batch.filter(({ key, state }) => state.error === "parse" && merged[key]?.error !== null);
  if (off.length === 0) return;
  notFeeds.push(...off.map(({ title }) => title));
  const keys = off.map(({ key }) => key);
  await changeSources((current) => setFeedsDisabled(current, keys, true));
}

/** Add results to the cache, which may have been changed, by this page or another tab, since the run read it. */
function mergeResults(current: FeedCache, batch: readonly FeedResult[], before: FeedCache): FeedCache {
  const next = { ...current };
  for (const { key, state } of batch) {
    const previous = before[key];
    const saved = current[key];
    const savedElsewhere = saved !== undefined && saved.fetchedAt !== previous?.fetchedAt;
    next[key] = savedElsewhere ? combine(state, saved, previous) : state;
  }
  return next;
}

/**
 * Two tabs asked for the same feed. A success counts more than an error, and new posts count more than none. The clock
 * only decides between equals, because it can be set back. New posts of the other one are added, so none is lost.
 */
function combine(mine: FeedState, theirs: FeedState, previous: FeedState | undefined): FeedState {
  const old = new Set(previous?.items.map((item) => item.id));
  const newItems = (state: FeedState) => state.items.filter((item) => !old.has(item.id));
  const worth = (state: FeedState) => (state.error === null ? 2 : 0) + (newItems(state).length > 0 ? 1 : 0);
  const isMine = worth(mine) === worth(theirs) ? mine.fetchedAt > theirs.fetchedAt : worth(mine) > worth(theirs);
  const [base, other] = isMine ? [mine, theirs] : [theirs, mine];
  const listed = new Set(base.items.map((item) => item.id));
  const missing = newItems(other).filter((item) => !listed.has(item.id));
  return missing.length === 0 ? base : { ...base, items: newestFirst([...base.items, ...missing]) };
}

/** Where the feed was last found, which may be another address than the bookmark's. */
const addressOf = (source: FeedSource, previous: FeedState | undefined) => previous?.feedUrl ?? source.url;

async function refreshOne(
  source: FeedSource,
  previous: FeedState | undefined,
  onServerState: (state: ServerState) => void,
): Promise<FeedState> {
  let next: FeedState;
  try {
    const loaded = await load(addressOf(source, previous), source.url, previous, onServerState);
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
  onServerState: (state: ServerState) => void,
): Promise<Extract<ResolvedFeed, { type: "feed" | "unchanged" }>> {
  if (!(await hasFeedAccess([address]))) throw new FeedLoadError("permission");
  // Validators only apply to the address they came from.
  const validators =
    previous?.feedUrl === address || (!previous?.feedUrl && address === original) ? previous : undefined;
  const resolved = await loadResolvedFeed(address, validators, onServerState);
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
  return newestFirst(items);
}

function newestFirst(items: readonly FeedItem[]): FeedItem[] {
  return items.toSorted((a, b) => b.publishedAt - a.publishedAt).slice(0, MAX_ITEMS_PER_FEED);
}
