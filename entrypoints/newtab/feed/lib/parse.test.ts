import { expect, test } from "vitest";

import { discoverFeedUrls } from "./discover";
import { FeedParseError, looksLikeHtml, parseFeed } from "./parse";

const FEED_URL = "https://example.com/feed.xml";

test("reads RSS items with media thumbnails and plain-text summaries", () => {
  const feed = parseFeed(
    `<?xml version="1.0"?>
    <rss version="2.0" xmlns:media="http://search.yahoo.com/mrss/" xmlns:content="http://purl.org/rss/1.0/modules/content/">
      <channel>
        <title>Example &amp; Co</title>
        <link>https://example.com/</link>
        <item>
          <title>First post</title>
          <link>https://example.com/first</link>
          <guid>first-id</guid>
          <pubDate>Mon, 02 Nov 2026 09:00:00 GMT</pubDate>
          <description><![CDATA[<p>Hello <b>world</b><script>alert(1)</script></p>]]></description>
          <media:content url="https://cdn.example.com/hero.jpg" medium="image" />
        </item>
        <item>
          <title>Second post</title>
          <link>/second</link>
          <content:encoded><![CDATA[<img src="/pixel.gif" width="1" height="1"><img src="/body.png"><p>Body</p>]]></content:encoded>
        </item>
        <item><title>Unsafe</title><link>javascript:alert(1)</link></item>
      </channel>
    </rss>`,
    FEED_URL,
  );
  expect(feed.title).toBe("Example & Co");
  expect(feed.siteUrl).toBe("https://example.com/");
  expect(feed.items).toEqual([
    {
      id: "first-id",
      title: "First post",
      url: "https://example.com/first",
      summary: "Hello world",
      image: "https://cdn.example.com/hero.jpg",
      publishedAt: Date.parse("2026-11-02T09:00:00Z"),
    },
    {
      id: "https://example.com/second",
      title: "Second post",
      url: "https://example.com/second",
      summary: "Body",
      image: "https://example.com/body.png",
      publishedAt: null,
    },
  ]);
});

test("reads Atom entries and image enclosures", () => {
  const feed = parseFeed(
    `<feed xmlns="http://www.w3.org/2005/Atom">
      <title>Atom blog</title>
      <link href="https://atom.example/" />
      <entry>
        <id>tag:atom.example,1</id>
        <title>Entry</title>
        <link rel="alternate" href="https://atom.example/entry" />
        <link rel="enclosure" type="image/jpeg" href="https://atom.example/cover.jpg" />
        <updated>2026-11-03T00:00:00Z</updated>
        <summary>Short</summary>
      </entry>
    </feed>`,
    "https://atom.example/feed",
  );
  expect(feed.title).toBe("Atom blog");
  expect(feed.items[0]).toMatchObject({
    url: "https://atom.example/entry",
    image: "https://atom.example/cover.jpg",
    summary: "Short",
    publishedAt: Date.parse("2026-11-03T00:00:00Z"),
  });
});

test("reads JSON Feed items", () => {
  const feed = parseFeed(
    JSON.stringify({
      version: "https://jsonfeed.org/version/1.1",
      title: "JSON blog",
      home_page_url: "https://json.example/",
      items: [{ id: "1", url: "https://json.example/1", title: "One", image: "https://json.example/1.png" }],
    }),
    "https://json.example/feed.json",
  );
  expect(feed.items[0]).toMatchObject({ title: "One", image: "https://json.example/1.png" });
});

test("rejects documents that are not feeds", () => {
  expect(() => parseFeed("<html><body>hi</body></html>", FEED_URL)).toThrow(FeedParseError);
  expect(() => parseFeed("{not json", FEED_URL)).toThrow(FeedParseError);
  expect(looksLikeHtml("<!DOCTYPE html><html></html>")).toBe(true);
  expect(looksLikeHtml("<rss></rss>")).toBe(false);
});

test("discovers feeds advertised by a page", () => {
  expect(
    discoverFeedUrls(
      `<html><head>
        <link rel="alternate" type="application/rss+xml" href="/rss.xml">
        <link rel="alternate" type="application/atom+xml" href="https://other.example/atom">
        <link rel="alternate" hreflang="ko" href="/ko">
      </head></html>`,
      "https://example.com/blog/",
    ),
  ).toEqual(["https://example.com/rss.xml", "https://other.example/atom"]);
});
