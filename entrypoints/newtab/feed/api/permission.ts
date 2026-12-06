import { browser } from "#imports";

/** One match pattern per origin. Feed access is requested per site, never for every site. */
export function originPatterns(urls: readonly string[]): string[] {
  const origins = new Set<string>();
  for (const url of urls) {
    try {
      origins.add(`${new URL(url).origin}/*`);
    } catch {
      // Ignore values that are not addresses.
    }
  }
  return [...origins];
}

export async function hasFeedAccess(urls: readonly string[]): Promise<boolean> {
  const origins = originPatterns(urls);
  if (origins.length === 0) return false;
  return browser.permissions.contains({ origins }).catch(() => false);
}

/** Must be called directly from a click handler: browsers only show the prompt for a user gesture. */
export function requestFeedAccess(urls: readonly string[]): Promise<boolean> {
  const origins = originPatterns(urls);
  if (origins.length === 0) return Promise.resolve(false);
  return browser.permissions.request({ origins }).catch(() => false);
}
