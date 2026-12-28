import { waitFor } from "@testing-library/react";
import { expect, test, vi } from "vitest";
import type { BookmarkTreeNode } from "~newtab/bookmark/model/types";
import { preferenceDefaults, preferenceStorage } from "~shared/lib/preferences";

import { browser } from "#imports";

import { mergeItems, refreshFeeds, takeNotFeeds } from "./refresh";
import { feedCacheStorage, leftResultsStorage, sourcesStorage } from "./store";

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

const post = (id: string) => ({ ...parsed(id, 1), publishedAt: 1 });
const savedFeed = (fetchedAt: number, ...ids: string[]) => ({
  fetchedAt,
  error: null,
  feedUrl: null,
  etag: '"v1"',
  lastModified: null,
  items: ids.map(post),
});

/** Follow one bookmark per name, at `https://{name}.example/rss`, and return the keys they are saved under. */
async function follow(...names: string[]) {
  vi.spyOn(browser.permissions, "contains").mockResolvedValue(true as never);
  await sourcesStorage.setValue({ folderIds: ["20"], disabled: [] });
  const marks = names.map((name, index) => mark(String(100 + index), name, `https://${name}.example/rss`));
  const getTree = vi.spyOn(browser.bookmarks, "getTree").mockResolvedValue(treeWith(...marks) as never);
  return {
    keys: names.map((name) => `https://${name}.example/rss`),
    unfollow: (name: string) =>
      getTree.mockResolvedValue(treeWith(...marks.filter((entry) => entry.title !== name)) as never),
  };
}

test("a run over many feeds saves them in a few writes, not one per feed", async () => {
  const { keys } = await follow(...Array.from({ length: 40 }, (_, index) => `feed${index}`));
  await feedCacheStorage.setValue(Object.fromEntries(keys.map((key) => [key, savedFeed(0, key)])));
  vi.stubGlobal(
    "fetch",
    vi.fn<typeof fetch>(async () => new Response(null, { status: 304 })),
  );
  const write = vi.spyOn(feedCacheStorage, "setValue");

  await refreshFeeds();

  const saved = await feedCacheStorage.getValue();
  expect(keys.every((key) => saved[key]!.fetchedAt > 0 && saved[key]!.items[0]?.id === key)).toBe(true);
  // The run takes milliseconds here: the first results, and the rest at the end. A slow machine may fit in a few more.
  expect(write.mock.calls.length).toBeLessThan(10);
});

test("posts are saved while another host has not answered yet", async () => {
  const { keys } = await follow("quick", "second", "stuck");
  let release: () => void = () => {};
  const gates = {
    second: new Promise<void>((resolve) => setTimeout(resolve, 100)),
    stuck: new Promise<void>((resolve) => {
      release = resolve;
    }),
  };
  vi.stubGlobal(
    "fetch",
    vi.fn<typeof fetch>(async (input) => {
      if (String(input).includes("second")) await gates.second;
      if (String(input).includes("stuck")) await gates.stuck;
      return new Response(RSS("any"));
    }),
  );

  const running = refreshFeeds();
  await waitFor(async () => expect(Object.keys(await feedCacheStorage.getValue())).toEqual([keys[0]]));
  await waitFor(async () => expect(Object.keys(await feedCacheStorage.getValue())).toEqual([keys[0], keys[1]]));
  release();
  await running;
  expect(Object.keys(await feedCacheStorage.getValue())).toEqual(keys);
});

test("what another tab changed during a run is kept", async () => {
  const { keys, unfollow } = await follow("mine", "failing", "unchanged", "removed");
  const [mine, failing, unchanged, removed] = keys as [string, string, string, string];
  await feedCacheStorage.setValue(Object.fromEntries(keys.map((key) => [key, savedFeed(0, "old")])));
  let release: () => void = () => {};
  const gate = new Promise<void>((resolve) => {
    release = resolve;
  });
  const fetchFeed = vi.fn<typeof fetch>(async (input) => {
    await gate;
    const url = String(input);
    if (url === failing) throw new TypeError("offline");
    return url === unchanged ? new Response(null, { status: 304 }) : new Response(RSS("new"));
  });
  vi.stubGlobal("fetch", fetchFeed);

  const running = refreshFeeds();
  await waitFor(() => expect(fetchFeed).toHaveBeenCalledTimes(4));
  // The other tab downloaded two of the feeds, and one was unfollowed.
  unfollow("removed");
  await feedCacheStorage.setValue({
    [mine]: savedFeed(0, "old"),
    [failing]: savedFeed(Date.now() - 1, "from the other tab"),
    [unchanged]: savedFeed(Date.now() - 1, "from the other tab"),
  });
  release();
  await running;

  const saved = await feedCacheStorage.getValue();
  expect(saved[mine]?.items[0]?.title).toBe("new post");
  expect(saved[failing]?.items[0]?.id).toBe("from the other tab");
  expect(saved[failing]?.error).toBeNull();
  expect(saved[unchanged]?.items[0]?.id).toBe("from the other tab");
  expect(saved[removed]).toBeUndefined();
});

test("when a batch does not fit in storage, the feeds that fit are saved, and no timer is left behind", async () => {
  const { keys } = await follow("small", "large", "other");
  vi.useFakeTimers({ toFake: ["setTimeout", "clearTimeout"] });
  vi.spyOn(console, "error").mockImplementation(() => {});
  vi.stubGlobal(
    "fetch",
    vi.fn<typeof fetch>(async (input) => new Response(RSS(String(input).includes("large") ? "large" : "small"))),
  );
  const write = feedCacheStorage.setValue;
  vi.spyOn(feedCacheStorage, "setValue").mockImplementation(async (cache) => {
    if (JSON.stringify(cache).includes("large post")) throw new Error("QUOTA_BYTES quota exceeded");
    await write(cache);
  });

  try {
    await refreshFeeds();
    expect(vi.getTimerCount()).toBe(0);
  } finally {
    vi.useRealTimers();
  }
  expect(Object.keys(await feedCacheStorage.getValue())).toEqual([keys[0], keys[2]]);
});

/** What this run and another tab each got for one feed that was saved with the post "old" before both. */
type Outcome = "downloaded" | "unchanged" | "failed";
const outcomes: Outcome[] = ["downloaded", "unchanged", "failed"];
const cases = outcomes.flatMap((mine) =>
  outcomes.flatMap((theirs) => [1000, -60_000].map((clock) => ({ mine, theirs, clock }))),
);

test.each(cases)(
  "no downloaded post is lost: this run $mine, another tab $theirs, its clock $clock ms away",
  async ({ mine, theirs, clock }) => {
    const { keys } = await follow("feed");
    const key = keys[0]!;
    await feedCacheStorage.setValue({ [key]: savedFeed(5, "old") });
    const answer = Promise.withResolvers<void>();
    const fetchFeed = vi.fn<typeof fetch>(async () => {
      await answer.promise;
      if (mine === "failed") throw new TypeError("offline");
      return mine === "unchanged" ? new Response(null, { status: 304 }) : new Response(RSS("mine"));
    });
    vi.stubGlobal("fetch", fetchFeed);

    const running = refreshFeeds();
    await waitFor(() => expect(fetchFeed).toHaveBeenCalledTimes(1));
    const other = savedFeed(Date.now() + clock, ...(theirs === "downloaded" ? ["theirs"] : ["old"]));
    await feedCacheStorage.setValue({ [key]: { ...other, error: theirs === "failed" ? "network" : null } });
    answer.resolve();
    await running;

    const state = (await feedCacheStorage.getValue())[key]!;
    const titles = new Set(state.items.map((item) => item.title));
    expect(titles.has("mine post")).toBe(mine === "downloaded");
    expect(titles.has("theirs")).toBe(theirs === "downloaded");
    // The posts from before only stay when nobody downloaded the feed again.
    expect(titles.has("old")).toBe(mine !== "downloaded" && theirs !== "downloaded");
    expect(state.error).toBe(mine === "failed" && theirs === "failed" ? "network" : null);
  },
);

test("a feed that another tab has just read is not switched off", async () => {
  const { keys } = await follow("feed");
  const answer = Promise.withResolvers<void>();
  const fetchFeed = vi.fn<typeof fetch>(async () => {
    await answer.promise;
    return new Response("<!doctype html><html><body>Sign in to this network</body></html>");
  });
  vi.stubGlobal("fetch", fetchFeed);

  const running = refreshFeeds();
  await waitFor(() => expect(fetchFeed).toHaveBeenCalledTimes(1));
  await feedCacheStorage.setValue({ [keys[0]!]: savedFeed(Date.now(), "theirs") });
  answer.resolve();
  await running;

  expect((await feedCacheStorage.getValue())[keys[0]!]?.items[0]?.id).toBe("theirs");
  expect((await sourcesStorage.getValue()).disabled).toEqual([]);
  expect(takeNotFeeds()).toEqual([]);
});

test("a feed switched off during a run keeps its posts, and one moved to a new address leaves no old copy", async () => {
  const { keys } = await follow("off", "moved");
  const answer = Promise.withResolvers<void>();
  const fetchFeed = vi.fn<typeof fetch>(async (input) => {
    await answer.promise;
    return new Response(RSS(String(input).includes("off") ? "off" : "moved"));
  });
  vi.stubGlobal("fetch", fetchFeed);

  const running = refreshFeeds();
  await waitFor(() => expect(fetchFeed).toHaveBeenCalledTimes(2));
  await sourcesStorage.setValue({ folderIds: ["20"], disabled: [keys[0]!] });
  vi.mocked(browser.bookmarks.getTree).mockResolvedValue(
    treeWith(mark("100", "off", keys[0]!), mark("101", "moved", "https://new.example/rss")) as never,
  );
  // Another tab has already loaded the new address.
  await feedCacheStorage.setValue({ "https://new.example/rss": savedFeed(Date.now(), "at the new address") });
  answer.resolve();
  await running;

  const saved = await feedCacheStorage.getValue();
  expect(Object.keys(saved).toSorted()).toEqual(["https://new.example/rss", keys[0]]);
  expect(saved[keys[0]!]?.items[0]?.title).toBe("off post");
  expect((await sourcesStorage.getValue()).disabled).toEqual([keys[0]]);
});

test("a page that closes during a run leaves its results in one write, and the next run saves them", async () => {
  const { keys } = await follow("quick", "waiting", "stuck");
  await feedCacheStorage.setValue(Object.fromEntries(keys.map((key) => [key, savedFeed(0, "old")])));
  const second = Promise.withResolvers<void>();
  const never = Promise.withResolvers<void>();
  const fetchFeed = vi.fn<typeof fetch>(async (input) => {
    if (String(input) === keys[1]) await second.promise;
    if (String(input) === keys[2]) await never.promise;
    return new Response(RSS("new"));
  });
  vi.stubGlobal("fetch", fetchFeed);

  const running = refreshFeeds();
  await waitFor(async () => expect((await feedCacheStorage.getValue())[keys[0]!]!.fetchedAt).toBeGreaterThan(0));
  second.resolve();
  // The second result now waits for the next batch.
  await new Promise((resolve) => setTimeout(resolve, 50));
  window.dispatchEvent(new Event("pagehide"));
  const left = await leftResultsStorage.getValue();
  expect(left?.results.map((result) => result.key)).toEqual([keys[1]]);

  // The page came back after all: it saves everything itself and leaves nothing behind.
  never.resolve();
  await running;
  expect(await leftResultsStorage.getValue()).toBeNull();

  // The page really closed: the cache is as it was, and another page starts a run.
  await feedCacheStorage.setValue({ [keys[1]!]: savedFeed(0, "old") });
  await leftResultsStorage.setValue(left);
  await follow("waiting");
  fetchFeed.mockClear();
  await refreshFeeds();
  expect((await feedCacheStorage.getValue())[keys[1]!]?.items.map((item) => item.title)).toEqual(["new post"]);
  expect(fetchFeed).not.toHaveBeenCalled();
  expect(await leftResultsStorage.getValue()).toBeNull();
});

test("feeds that another tab is loading are not requested again, also when the reader refreshes", async () => {
  const { keys } = await follow("first", "second");
  await feedCacheStorage.setValue(Object.fromEntries(keys.map((key) => [key, savedFeed(0, "old")])));
  const fetchFeed = vi.fn<typeof fetch>(async () => new Response(RSS("new")));
  vi.stubGlobal("fetch", fetchFeed);
  let release: () => void = () => {};
  const otherTab = navigator.locks.request(
    "min:feed-refresh",
    () => new Promise<void>((resolve) => (release = resolve)),
  );

  const running = refreshFeeds(true);
  await feedCacheStorage.setValue({ [keys[0]!]: savedFeed(Date.now(), "read"), [keys[1]!]: savedFeed(0, "old") });
  release();
  await Promise.all([otherTab, running]);

  expect(fetchFeed.mock.calls.map(([url]) => String(url))).toEqual([keys[1]]);
  expect((await feedCacheStorage.getValue())[keys[0]!]?.items[0]?.id).toBe("read");
});

test("a page that another tab found not to be a feed is told to the reader of this tab too", async () => {
  const { keys } = await follow("page", "off");
  const [page, off] = keys as [string, string];
  const notAFeed = (fetchedAt: number) => ({ ...savedFeed(fetchedAt), error: "parse" as const });
  await feedCacheStorage.setValue({ [off]: notAFeed(Date.now() - 1000) });
  await sourcesStorage.setValue({ folderIds: ["20"], disabled: [off] });
  let release: () => void = () => {};
  const otherTab = navigator.locks.request(
    "min:feed-refresh",
    () => new Promise<void>((resolve) => (release = resolve)),
  );

  const running = refreshFeeds();
  await feedCacheStorage.setValue({ [page]: notAFeed(Date.now()), [off]: notAFeed(Date.now() - 1000) });
  await sourcesStorage.setValue({ folderIds: ["20"], disabled: [off, page] });
  release();
  await Promise.all([otherTab, running]);

  expect(takeNotFeeds()).toEqual(["page"]);
});
