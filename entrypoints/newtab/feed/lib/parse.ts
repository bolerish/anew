import { htmlToText, toWebUrl, truncate } from "./text";

export type ParsedItem = {
  id: string;
  title: string;
  url: string;
  summary: string;
  image: string | null;
  publishedAt: number | null;
};
export type ParsedFeed = { title: string; siteUrl: string | null; items: ParsedItem[] };

export class FeedParseError extends Error {}

/** Parse RSS 2.0, RSS 1.0, Atom, or JSON Feed text. Throws {@link FeedParseError} for anything else. */
export function parseFeed(text: string, feedUrl: string): ParsedFeed {
  const source = text.trimStart();
  if (source.startsWith("{")) return parseJsonFeed(source, feedUrl);
  const doc = new DOMParser().parseFromString(source, "application/xml");
  const root = doc.documentElement;
  if (!root || doc.getElementsByTagName("parsererror").length > 0) throw new FeedParseError("Invalid XML");
  if (root.localName === "feed") return parseAtom(root, feedUrl);
  if (root.localName === "rss" || root.localName === "RDF") return parseRss(root, feedUrl);
  throw new FeedParseError("Not a feed");
}

/** Whether the response body is markup that may link to a feed instead of being one. */
export function looksLikeHtml(text: string): boolean {
  return /^\s*(<!doctype html|<html)/i.test(text);
}

function parseRss(root: Element, feedUrl: string): ParsedFeed {
  const channel = firstDescendant(root, "channel") ?? root;
  const items: ParsedItem[] = [];
  for (const node of descendants(root, "item")) {
    const url = toWebUrl(text(node, "link") || text(node, "guid"), feedUrl);
    if (!url) continue;
    const html = text(node, "encoded") || text(node, "description");
    const description = text(node, "description");
    items.push(
      buildItem({
        id: text(node, "guid") || url,
        title: text(node, "title"),
        url,
        html: description || html,
        image: mediaImage(node, feedUrl) ?? firstImageIn(html || description, url),
        date: text(node, "pubDate") || text(node, "date"),
      }),
    );
  }
  return { title: htmlToText(text(channel, "title")), siteUrl: toWebUrl(text(channel, "link"), feedUrl), items };
}

function parseAtom(root: Element, feedUrl: string): ParsedFeed {
  const items: ParsedItem[] = [];
  for (const node of children(root, "entry")) {
    const links = children(node, "link");
    const alternate = links.find((link) => !link.getAttribute("rel") || link.getAttribute("rel") === "alternate");
    const url = toWebUrl(alternate?.getAttribute("href"), feedUrl);
    if (!url) continue;
    const html = text(node, "content") || text(node, "summary");
    const summary = text(node, "summary");
    const enclosure = links.find(
      (link) => link.getAttribute("rel") === "enclosure" && link.getAttribute("type")?.startsWith("image/"),
    );
    items.push(
      buildItem({
        id: text(node, "id") || url,
        title: text(node, "title"),
        url,
        html: summary || html,
        image:
          mediaImage(node, feedUrl) ?? toWebUrl(enclosure?.getAttribute("href"), feedUrl) ?? firstImageIn(html, url),
        date: text(node, "published") || text(node, "updated"),
      }),
    );
  }
  const alternate = children(root, "link").find(
    (link) => !link.getAttribute("rel") || link.getAttribute("rel") === "alternate",
  );
  return {
    title: htmlToText(text(root, "title")),
    siteUrl: toWebUrl(alternate?.getAttribute("href"), feedUrl),
    items,
  };
}

function parseJsonFeed(source: string, feedUrl: string): ParsedFeed {
  let data: unknown;
  try {
    data = JSON.parse(source);
  } catch {
    throw new FeedParseError("Invalid JSON");
  }
  if (!isRecord(data) || !Array.isArray(data.items) || !String(data.version ?? "").includes("jsonfeed.org")) {
    throw new FeedParseError("Not a JSON Feed");
  }
  const items: ParsedItem[] = [];
  for (const raw of data.items) {
    if (!isRecord(raw)) continue;
    const url = toWebUrl(str(raw.url) || str(raw.external_url), feedUrl);
    if (!url) continue;
    const html = str(raw.summary) || str(raw.content_html) || str(raw.content_text);
    items.push(
      buildItem({
        id: str(raw.id) || url,
        title: str(raw.title),
        url,
        html,
        image: toWebUrl(str(raw.image) || str(raw.banner_image), url) ?? firstImageIn(str(raw.content_html), url),
        date: str(raw.date_published) || str(raw.date_modified),
      }),
    );
  }
  return { title: htmlToText(str(data.title)), siteUrl: toWebUrl(str(data.home_page_url), feedUrl), items };
}

function buildItem(input: {
  id: string;
  title: string;
  url: string;
  html: string;
  image: string | null;
  date: string;
}): ParsedItem {
  const title = htmlToText(input.title);
  const summary = htmlToText(input.html);
  const time = input.date ? Date.parse(input.date) : Number.NaN;
  return {
    id: input.id,
    title: title || input.url,
    url: input.url,
    summary: summary === title ? "" : truncate(summary),
    image: input.image,
    publishedAt: Number.isFinite(time) ? time : null,
  };
}

/** Pick the hero image from `media:*` tags and image enclosures. */
function mediaImage(node: Element, base: string): string | null {
  const candidates = [
    ...descendants(node, "content").filter((element) => isImageMedia(element)),
    ...descendants(node, "thumbnail"),
    ...children(node, "enclosure").filter((element) => element.getAttribute("type")?.startsWith("image/")),
  ];
  for (const candidate of candidates) {
    const url = toWebUrl(candidate.getAttribute("url") ?? candidate.getAttribute("href"), base);
    if (url) return url;
  }
  return null;
}

function isImageMedia(element: Element): boolean {
  if (!element.namespaceURI?.includes("search.yahoo.com/mrss")) return false;
  const type = element.getAttribute("type");
  const medium = element.getAttribute("medium");
  return medium === "image" || Boolean(type?.startsWith("image/")) || (!type && !medium && hasImageExtension(element));
}

function hasImageExtension(element: Element): boolean {
  return /\.(avif|gif|jpe?g|png|webp)(\?|$)/i.test(element.getAttribute("url") ?? "");
}

/** First non-tracking image in item markup. */
function firstImageIn(html: string, base: string): string | null {
  if (!html) return null;
  const body = new DOMParser().parseFromString(html, "text/html").body;
  for (const image of body.querySelectorAll("img")) {
    const width = Number(image.getAttribute("width"));
    const height = Number(image.getAttribute("height"));
    if ((width > 0 && width <= 2) || (height > 0 && height <= 2)) continue;
    const url = toWebUrl(image.getAttribute("src"), base);
    if (url) return url;
  }
  return null;
}

/** Direct children matching a local name, ignoring XML namespace prefixes. */
function children(parent: Element, localName: string): Element[] {
  return Array.from(parent.children).filter((child) => child.localName === localName);
}
function descendants(parent: Element, localName: string): Element[] {
  return Array.from(parent.getElementsByTagNameNS("*", localName));
}
function firstDescendant(parent: Element, localName: string): Element | undefined {
  return descendants(parent, localName)[0];
}
function text(parent: Element, localName: string): string {
  return children(parent, localName)[0]?.textContent?.trim() ?? "";
}
function str(value: unknown): string {
  return typeof value === "string" ? value : "";
}
function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null;
}
