import { loadFeed, type LoadedFeed, type ServerState, type Validators } from "./load";
import { hasFeedAccess } from "./permission";

export type ResolvedFeed =
  | (Extract<LoadedFeed, { type: "feed" }> & { feedUrl: string })
  | { type: "unchanged" }
  /** The page lists feeds, but none on a site we may read. */
  | { type: "noAccess"; urls: string[] }
  /** The page lists feeds, and the first one we may read did not load as a feed. */
  | { type: "notAFeed"; urls: string[] };

/**
 * Load the feed at `url`. A page that only lists feeds resolves to the first one on a site we may read.
 * The validators are sent with the first request only. Errors from loading are thrown as `FeedLoadError`.
 */
export async function loadResolvedFeed(
  url: string,
  validators?: Partial<Validators>,
  onServerState?: (state: ServerState) => void,
): Promise<ResolvedFeed> {
  const loaded = await loadFeed(url, validators, onServerState);
  if (loaded.type === "unchanged") return loaded;
  if (loaded.type === "feed") return { ...loaded, feedUrl: url };
  const access = await Promise.all(loaded.urls.map((candidate) => hasFeedAccess([candidate])));
  const candidate = loaded.urls.find((_, index) => access[index]);
  if (!candidate) return { type: "noAccess", urls: loaded.urls };
  const feed = await loadFeed(candidate, undefined, onServerState);
  if (feed.type !== "feed") return { type: "notAFeed", urls: loaded.urls };
  return { ...feed, feedUrl: candidate };
}
