import { discoverFeedUrls } from "../lib/discover";
import { FeedParseError, looksLikeHtml, parseFeed, type ParsedFeed } from "../lib/parse";
import { closePartialFeed } from "../lib/partial";
import type { FeedError } from "../model/types";

const TIMEOUT_MS = 15_000;
/** A server that has not started to answer by now is silent. It may still answer before the timeout. */
const SILENT_MS = 2_000;
export type ServerState = "silent" | "answered";
/** Only this much of a download is read: the newest posts come first, and some feeds are tens of megabytes. */
const MAX_BYTES = 3_000_000;
const ACCEPT =
  "application/rss+xml, application/atom+xml, application/feed+json, application/json;q=0.9, application/xml;q=0.8, text/xml;q=0.8, text/html;q=0.5";

export class FeedLoadError extends Error {
  constructor(
    readonly kind: FeedError,
    /** For a missing permission: the feed address that still needs access. */
    readonly feedUrl?: string,
  ) {
    super(kind);
  }
}

export type Validators = { etag: string | null; lastModified: string | null };
export type LoadedFeed =
  | ({ type: "feed"; feed: ParsedFeed } & Validators)
  | { type: "discovered"; urls: string[] }
  | { type: "unchanged" };

/** The start of a response, and whether the rest was left unread. */
async function readHead(response: Response, limit: number): Promise<{ text: string; truncated: boolean }> {
  if (!response.body) {
    const text = await response.text();
    return { text: text.slice(0, limit), truncated: text.length > limit };
  }
  const decoder = new TextDecoder();
  let text = "";
  let bytes = 0;
  // Leaving the loop early cancels the download.
  for await (const chunk of response.body) {
    bytes += chunk.byteLength;
    text += decoder.decode(chunk, { stream: true });
    if (bytes >= limit) return { text: text.slice(0, limit), truncated: true };
  }
  return { text: text + decoder.decode(), truncated: false };
}

/**
 * Download and parse one feed. A web page that advertises feeds resolves to their addresses instead.
 * Passing the validators from the last download makes the server answer "not modified" when nothing changed.
 * `onServerState` hears when the server has been silent for a while, and when it starts its answer.
 */
export async function loadFeed(
  url: string,
  previous?: Partial<Validators>,
  onServerState: (state: ServerState) => void = () => {},
): Promise<LoadedFeed> {
  let text: string;
  let truncated: boolean;
  let finalUrl = url;
  let validators: Validators = { etag: null, lastModified: null };
  const silent = setTimeout(() => onServerState("silent"), SILENT_MS);
  try {
    const headers: Record<string, string> = { accept: ACCEPT };
    if (previous?.etag) headers["if-none-match"] = previous.etag;
    if (previous?.lastModified) headers["if-modified-since"] = previous.lastModified;
    const response = await fetch(url, { credentials: "omit", headers, signal: AbortSignal.timeout(TIMEOUT_MS) });
    clearTimeout(silent);
    onServerState("answered");
    if (response.status === 304) return { type: "unchanged" };
    if (!response.ok) throw new FeedLoadError("network");
    ({ text, truncated } = await readHead(response, MAX_BYTES));
    finalUrl = response.url || url;
    validators = { etag: response.headers.get("etag"), lastModified: response.headers.get("last-modified") };
  } catch (error) {
    throw error instanceof FeedLoadError ? error : new FeedLoadError("network");
  } finally {
    clearTimeout(silent);
  }
  if (looksLikeHtml(text)) {
    const urls = discoverFeedUrls(text, finalUrl);
    if (urls.length === 0) throw new FeedLoadError("parse");
    return { type: "discovered", urls };
  }
  if (truncated) {
    const closed = closePartialFeed(text);
    // JSON Feed cannot be cut after a whole entry, so a large one cannot be read at all.
    if (closed === null) throw new FeedLoadError(text.trimStart().startsWith("{") ? "tooLarge" : "parse");
    text = closed;
  }
  try {
    return { type: "feed", feed: parseFeed(text, finalUrl), ...validators };
  } catch (error) {
    if (error instanceof FeedParseError) throw new FeedLoadError("parse");
    throw error;
  }
}
