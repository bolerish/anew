import { expect, test } from "vitest";

import type { FeedCache, FeedItem } from "../model/types";
import type { FeedSource } from "./sources";
import { selectTimeline } from "./timeline";

const feed = (key: string, groupId = "g1", disabled = false): FeedSource => ({
  key,
  bookmarkId: key,
  url: key,
  title: key,
  groupId,
  disabled,
});
const post = (id: string, url: string, publishedAt = 0): FeedItem => ({
  id,
  title: id,
  url,
  summary: "",
  image: null,
  publishedAt,
});
const cacheOf = (items: Record<string, FeedItem[]>): FeedCache =>
  Object.fromEntries(
    Object.entries(items).map(([key, list]) => [
      key,
      { fetchedAt: 0, error: null, feedUrl: null, etag: null, lastModified: null, items: list },
    ]),
  );

test("two bookmarks that lead to the same RSS list each post once", () => {
  const a = feed("https://cassidoo.co/post/using-monolisa/");
  const b = feed("https://cassidoo.co/tag/musings/");
  const posts = [post("1", "https://cassidoo.co/post/one/", 2), post("2", "https://cassidoo.co/post/two/", 1)];
  const timeline = selectTimeline([a, b], cacheOf({ [a.key]: posts, [b.key]: posts }), null);
  expect(timeline.map((item) => item.id)).toEqual(["1", "2"]);
  expect(timeline[0].feed.key).toBe(a.key);
});

test("the same post under different ids, a trailing slash or a fragment is one post", () => {
  const a = feed("a");
  const b = feed("b");
  const timeline = selectTimeline(
    [a, b],
    cacheOf({ a: [post("x", "https://blog.example/post")], b: [post("y", "https://blog.example/post/#top")] }),
    null,
  );
  expect(timeline).toHaveLength(1);
});

test("a post stays with the first feed that lists it, even when another group is in view", () => {
  const a = feed("a", "g1");
  const b = feed("b", "g2");
  const shared = post("1", "https://blog.example/post");
  const cache = cacheOf({ a: [shared], b: [shared, post("2", "https://blog.example/other")] });
  expect(selectTimeline([a, b], cache, "g1").map((item) => item.id)).toEqual(["1"]);
  expect(selectTimeline([a, b], cache, "g2").map((item) => item.id)).toEqual(["2"]);
});

test("a switched-off feed does not hide the posts of the one that is on", () => {
  const off = feed("a", "g1", true);
  const on = feed("b");
  const shared = post("1", "https://blog.example/post");
  expect(selectTimeline([off, on], cacheOf({ a: [shared], b: [shared] }), null).map((item) => item.feed.key)).toEqual([
    "b",
  ]);
});

test("posts of one feed that share an address are all kept", () => {
  const a = feed("a");
  const home = "https://status.example/";
  expect(selectTimeline([a], cacheOf({ a: [post("1", home), post("2", home)] }), null)).toHaveLength(2);
});

test("an address that does not parse stands for itself", () => {
  const a = feed("a");
  const b = feed("b");
  const cache = cacheOf({ a: [post("1", "not a url")], b: [post("2", "not a url"), post("3", "another")] });
  expect(selectTimeline([a, b], cache, null).map((item) => item.id)).toEqual(["1", "3"]);
});
