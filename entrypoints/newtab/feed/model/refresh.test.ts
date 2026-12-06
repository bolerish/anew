import { waitFor } from "@testing-library/react";
import { expect, test, vi } from "vitest";
import type { BookmarkTreeNode } from "~newtab/bookmark/model/types";
import { preferenceDefaults, preferenceStorage } from "~shared/lib/preferences";

import { browser } from "#imports";

import { mergeItems, refreshFeeds, takeNotFeeds } from "./refresh";
import { feedCacheStorage, sourcesStorage } from "./store";

/** Pretend the saved feeds were fetched a while ago. */
async function ageCache(ms: number) {
  const cache = await feedCacheStorage.getValue();
  await feedCacheStorage.setValue(
    Object.fromEntries(
      Object.entries(cache).map(([key, state]) => [key, { ...state, fetchedAt: state.fetchedAt - ms }]),
    ),
  );
}

const parsed = (id: string, publishedAt: number | null) => ({
  id,
  title: id,
  url: `https://x.example/${id}`,
  summary: "",
  image: null,
  publishedAt,
});

test("undated items keep the time they were first seen", () => {
  const previous = [{ ...parsed("old", null), publishedAt: 50 }];
  const merged = mergeItems(previous, [parsed("old", null), parsed("new", null), parsed("dated", 80)], 100);
  expect(merged.map((item) => [item.id, item.publishedAt])).toEqual([
    ["new", 100],
    ["dated", 80],
    ["old", 50],
  ]);
});

test("keeps only the newest items", () => {
  const many = Array.from({ length: 40 }, (_, index) => parsed(String(index), index));
  const merged = mergeItems([], many, 0);
  expect(merged).toHaveLength(30);
  expect(merged[0]?.id).toBe("39");
});

const RSS = (title: string) =>
  `<rss version="2.0"><channel><title>${title}</title><item><title>${title} post</title><link>https://${title}.example/p</link></item></channel></rss>`;

const mark = (id: string, title: string, url: string): BookmarkTreeNode => ({ id, title, url });
const treeWith = (...marks: BookmarkTreeNode[]): BookmarkTreeNode[] => [
  {
    id: "0",
    title: "",
    children: [{ id: "1", title: "Bookmarks bar", children: [{ id: "20", title: "RSS", children: marks }] }],
  },
];

test("a feed added while a refresh is running is loaded by a follow-up run", async () => {
  vi.spyOn(browser.permissions, "contains").mockResolvedValue(true as never);
  await sourcesStorage.setValue({ folderIds: ["20"], disabled: [] });
  const first = mark("21", "First", "https://first.example/rss");
  const second = mark("22", "Second", "https://second.example/rss");
  const getTree = vi.spyOn(browser.bookmarks, "getTree").mockResolvedValue(treeWith(first) as never);
  let releaseFirst: () => void = () => {};
  const gate = new Promise<void>((resolve) => {
    releaseFirst = resolve;
  });
  const fetchFeed = vi.fn<typeof fetch>(async (input) => {
    const url = String(input);
    if (url.includes("first")) await gate;
    return new Response(RSS(url.includes("first") ? "first" : "second"));
  });
  vi.stubGlobal("fetch", fetchFeed);

  const firstRun = refreshFeeds();
  await waitFor(() => expect(fetchFeed).toHaveBeenCalledTimes(1));
  getTree.mockResolvedValue(treeWith(first, second) as never);
  const secondRun = refreshFeeds();
  releaseFirst();
  await Promise.all([firstRun, secondRun]);

  expect(fetchFeed).toHaveBeenCalledTimes(2);
  expect(Object.keys(await feedCacheStorage.getValue())).toHaveLength(2);
});

test("a bookmark that points at a site page remembers the feed found there", async () => {
  vi.spyOn(browser.permissions, "contains").mockResolvedValue(true as never);
  await sourcesStorage.setValue({ folderIds: ["20"], disabled: [] });
  vi.spyOn(browser.bookmarks, "getTree").mockResolvedValue(
    treeWith(mark("21", "Blog", "https://blog.example/")) as never,
  );
  const fetchFeed = vi.fn<typeof fetch>(async (input) =>
    String(input) === "https://blog.example/"
      ? new Response(
          '<!doctype html><html><head><link rel="alternate" type="application/rss+xml" href="/feed.xml"></head></html>',
        )
      : new Response(RSS("blog")),
  );
  vi.stubGlobal("fetch", fetchFeed);

  await refreshFeeds();
  const [state] = Object.values(await feedCacheStorage.getValue());
  expect(state?.feedUrl).toBe("https://blog.example/feed.xml");
  expect(state?.items).toHaveLength(1);

  fetchFeed.mockClear();
  await ageCache(10 * 60 * 1000);
  await refreshFeeds(true);
  expect(fetchFeed).toHaveBeenCalledTimes(1);
  expect(String(fetchFeed.mock.calls[0]?.[0])).toBe("https://blog.example/feed.xml");
});

test("a page that is not a feed is switched off and told to the reader, and switched-off feeds are skipped", async () => {
  vi.spyOn(browser.permissions, "contains").mockResolvedValue(true as never);
  await sourcesStorage.setValue({ folderIds: ["20"], disabled: ["https://off.example/rss"] });
  vi.spyOn(browser.bookmarks, "getTree").mockResolvedValue(
    treeWith(mark("21", "Plain", "https://plain.example/"), mark("22", "Off", "https://off.example/rss")) as never,
  );
  const fetchFeed = vi.fn<typeof fetch>(async () => new Response("<!doctype html><html><body>hello</body></html>"));
  vi.stubGlobal("fetch", fetchFeed);

  await refreshFeeds();
  expect(fetchFeed).toHaveBeenCalledTimes(1);
  expect(Object.values(await feedCacheStorage.getValue())[0]?.error).toBe("parse");
  expect((await sourcesStorage.getValue()).disabled.toSorted()).toEqual([
    "https://off.example/rss",
    "https://plain.example/",
  ]);
  expect(takeNotFeeds()).toEqual(["Plain"]);
  expect(takeNotFeeds()).toEqual([]);

  // Switched off, it is not asked again, not even by the refresh button.
  await ageCache(10 * 60 * 1000);
  await refreshFeeds(true);
  expect(fetchFeed).toHaveBeenCalledTimes(1);
});

test("a network error does not switch a feed off", async () => {
  vi.spyOn(browser.permissions, "contains").mockResolvedValue(true as never);
  await sourcesStorage.setValue({ folderIds: ["20"], disabled: [] });
  vi.spyOn(browser.bookmarks, "getTree").mockResolvedValue(treeWith(mark("21", "A", "https://a.example/rss")) as never);
  vi.stubGlobal("fetch", vi.fn<typeof fetch>().mockRejectedValue(new TypeError("offline")));

  await refreshFeeds();
  expect(Object.values(await feedCacheStorage.getValue())[0]?.error).toBe("network");
  expect((await sourcesStorage.getValue()).disabled).toEqual([]);
  expect(takeNotFeeds()).toEqual([]);
});

test("a feed is fetched again only when it is three hours old, and the refresh button waits two minutes", async () => {
  vi.spyOn(browser.permissions, "contains").mockResolvedValue(true as never);
  await sourcesStorage.setValue({ folderIds: ["20"], disabled: [] });
  vi.spyOn(browser.bookmarks, "getTree").mockResolvedValue(treeWith(mark("21", "A", "https://a.example/rss")) as never);
  const fetchFeed = vi.fn<typeof fetch>(async () => new Response(RSS("a")));
  vi.stubGlobal("fetch", fetchFeed);

  await refreshFeeds();
  await refreshFeeds();
  await refreshFeeds(true);
  expect(fetchFeed).toHaveBeenCalledTimes(1);

  await ageCache(30 * 60 * 1000);
  await refreshFeeds();
  expect(fetchFeed).toHaveBeenCalledTimes(1);
  await refreshFeeds(true);
  expect(fetchFeed).toHaveBeenCalledTimes(2);

  await ageCache(2 * 60 * 60 * 1000);
  await refreshFeeds();
  expect(fetchFeed).toHaveBeenCalledTimes(2);

  await ageCache(2 * 60 * 60 * 1000);
  await refreshFeeds();
  expect(fetchFeed).toHaveBeenCalledTimes(3);
});

test("the interval chosen in the settings decides when a feed is fetched again", async () => {
  vi.spyOn(browser.permissions, "contains").mockResolvedValue(true as never);
  await sourcesStorage.setValue({ folderIds: ["20"], disabled: [] });
  await preferenceStorage.setValue({ ...preferenceDefaults, rssInterval: 360 });
  vi.spyOn(browser.bookmarks, "getTree").mockResolvedValue(treeWith(mark("21", "A", "https://a.example/rss")) as never);
  const fetchFeed = vi.fn<typeof fetch>(async () => new Response(RSS("a")));
  vi.stubGlobal("fetch", fetchFeed);

  await refreshFeeds();
  await ageCache(2 * 60 * 60 * 1000);
  await refreshFeeds();
  expect(fetchFeed).toHaveBeenCalledTimes(1);

  await ageCache(5 * 60 * 60 * 1000);
  await refreshFeeds();
  expect(fetchFeed).toHaveBeenCalledTimes(2);
  await preferenceStorage.setValue(preferenceDefaults);
});

test("the server's validators are sent back, and a not-modified reply keeps the saved posts", async () => {
  vi.spyOn(browser.permissions, "contains").mockResolvedValue(true as never);
  await sourcesStorage.setValue({ folderIds: ["20"], disabled: [] });
  vi.spyOn(browser.bookmarks, "getTree").mockResolvedValue(treeWith(mark("21", "A", "https://a.example/rss")) as never);
  const fetchFeed = vi.fn<typeof fetch>(async (_input, init) =>
    new Headers(init?.headers).get("if-none-match") === '"v1"'
      ? new Response(null, { status: 304 })
      : new Response(RSS("a"), { headers: { etag: '"v1"', "last-modified": "Mon, 02 Nov 2026 09:00:00 GMT" } }),
  );
  vi.stubGlobal("fetch", fetchFeed);

  await refreshFeeds();
  const [first] = Object.values(await feedCacheStorage.getValue());
  expect(first?.etag).toBe('"v1"');
  expect(first?.items).toHaveLength(1);

  await ageCache(4 * 60 * 60 * 1000);
  await refreshFeeds();
  const sent = new Headers(fetchFeed.mock.calls[1]?.[1]?.headers);
  expect(sent.get("if-none-match")).toBe('"v1"');
  expect(sent.get("if-modified-since")).toBe("Mon, 02 Nov 2026 09:00:00 GMT");
  const [second] = Object.values(await feedCacheStorage.getValue());
  expect(second?.items).toEqual(first?.items);
  expect(second?.error).toBeNull();
  expect(second!.fetchedAt).toBeGreaterThan(first!.fetchedAt - 1);
});

test("a feed that was waiting for access loads on the next refresh once access is granted", async () => {
  const contains = vi.spyOn(browser.permissions, "contains").mockResolvedValue(false as never);
  await sourcesStorage.setValue({ folderIds: ["20"], disabled: [] });
  vi.spyOn(browser.bookmarks, "getTree").mockResolvedValue(treeWith(mark("21", "A", "https://a.example/rss")) as never);
  const fetchFeed = vi.fn<typeof fetch>(async () => new Response(RSS("a")));
  vi.stubGlobal("fetch", fetchFeed);

  await refreshFeeds();
  expect(Object.values(await feedCacheStorage.getValue())[0]?.error).toBe("permission");
  expect(fetchFeed).not.toHaveBeenCalled();

  // Seconds later, with no waiting for the hour or the two minutes that apply to fetched feeds.
  contains.mockResolvedValue(true as never);
  await refreshFeeds();
  const [state] = Object.values(await feedCacheStorage.getValue());
  expect(state?.error).toBeNull();
  expect(state?.items).toHaveLength(1);
  expect(fetchFeed).toHaveBeenCalledTimes(1);
});

test("a page whose feed lives on another site asks for that site too", async () => {
  const allowed = new Set(["https://blog.example/*"]);
  vi.spyOn(browser.permissions, "contains").mockImplementation((async ({ origins }: { origins: string[] }) =>
    origins.every((origin) => allowed.has(origin))) as never);
  await sourcesStorage.setValue({ folderIds: ["20"], disabled: [] });
  vi.spyOn(browser.bookmarks, "getTree").mockResolvedValue(
    treeWith(mark("21", "Blog", "https://blog.example/")) as never,
  );
  const fetchFeed = vi.fn<typeof fetch>(async (input) =>
    String(input) === "https://blog.example/"
      ? new Response(
          '<!doctype html><html><head><link rel="alternate" type="application/rss+xml" href="https://feeds.example.net/blog.xml"></head></html>',
        )
      : new Response(RSS("blog")),
  );
  vi.stubGlobal("fetch", fetchFeed);

  await refreshFeeds();
  const [waiting] = Object.values(await feedCacheStorage.getValue());
  expect(waiting?.error).toBe("permission");
  expect(waiting?.feedUrl).toBe("https://feeds.example.net/blog.xml");

  allowed.add("https://feeds.example.net/*");
  await refreshFeeds();
  const [loaded] = Object.values(await feedCacheStorage.getValue());
  expect(loaded?.error).toBeNull();
  expect(loaded?.items).toHaveLength(1);
});

test("a feed found earlier on another site that now only lists feeds on sites not allowed is not RSS", async () => {
  const allowed = new Set(["https://blog.example/*", "https://feeds.example.net/*"]);
  vi.spyOn(browser.permissions, "contains").mockImplementation((async ({ origins }: { origins: string[] }) =>
    origins.every((origin) => allowed.has(origin))) as never);
  await sourcesStorage.setValue({ folderIds: ["20"], disabled: [] });
  vi.spyOn(browser.bookmarks, "getTree").mockResolvedValue(
    treeWith(mark("21", "Blog", "https://blog.example/")) as never,
  );
  await feedCacheStorage.setValue({
    "https://blog.example/": {
      fetchedAt: 0,
      error: null,
      feedUrl: "https://feeds.example.net/blog.xml",
      etag: null,
      lastModified: null,
      items: [],
    },
  });
  vi.stubGlobal(
    "fetch",
    vi.fn<typeof fetch>(
      async () =>
        new Response(
          '<!doctype html><html><head><link rel="alternate" type="application/rss+xml" href="https://elsewhere.example/blog.xml"></head></html>',
        ),
    ),
  );

  await refreshFeeds();
  const [state] = Object.values(await feedCacheStorage.getValue());
  expect(state?.error).toBe("parse");
  expect(state?.feedUrl).toBe("https://feeds.example.net/blog.xml");
  expect((await sourcesStorage.getValue()).disabled).toEqual(["https://blog.example/"]);
  expect(takeNotFeeds()).toEqual(["Blog"]);
});

test("a page whose readable feed turns out to be another page is not RSS", async () => {
  vi.spyOn(browser.permissions, "contains").mockResolvedValue(true as never);
  await sourcesStorage.setValue({ folderIds: ["20"], disabled: [] });
  vi.spyOn(browser.bookmarks, "getTree").mockResolvedValue(
    treeWith(mark("21", "Blog", "https://blog.example/")) as never,
  );
  const link = (href: string) =>
    `<!doctype html><html><head><link rel="alternate" type="application/rss+xml" href="${href}"></head></html>`;
  vi.stubGlobal(
    "fetch",
    vi.fn<typeof fetch>(async (input) =>
      String(input) === "https://blog.example/" ? new Response(link("/feed.xml")) : new Response(link("/other.xml")),
    ),
  );

  await refreshFeeds();
  const [state] = Object.values(await feedCacheStorage.getValue());
  expect(state?.error).toBe("parse");
  expect(state?.feedUrl).toBeNull();
  expect(takeNotFeeds()).toEqual(["Blog"]);
});
