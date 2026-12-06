import { toWebUrl } from "./text";

const FEED_TYPES = /(rss|atom|feed)\+?(xml|json)|application\/(rss|atom)|feed\+json/i;

/** Find feed addresses advertised by a page via `<link rel="alternate">`. */
export function discoverFeedUrls(html: string, pageUrl: string): string[] {
  const doc = new DOMParser().parseFromString(html, "text/html");
  const urls: string[] = [];
  for (const link of doc.querySelectorAll("link[rel~='alternate'][href]")) {
    if (!FEED_TYPES.test(link.getAttribute("type") ?? "")) continue;
    const url = toWebUrl(link.getAttribute("href"), pageUrl);
    if (url && !urls.includes(url)) urls.push(url);
  }
  return urls;
}
