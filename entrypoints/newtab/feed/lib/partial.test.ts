import { expect, test } from "vitest";

import { parseFeed } from "./parse";
import { closePartialFeed } from "./partial";

const BASE = "https://blog.example/";

test("a cut RSS feed is closed after its last whole item and parses", () => {
  const whole =
    '<?xml version="1.0"?><rss version="2.0"><channel><title>Blog</title>' +
    "<item><title>New</title><link>https://blog.example/new</link></item>" +
    "<item><title>Old</title><link>https://blog.example/old</link></item></channel></rss>";
  const cut = whole.slice(0, whole.indexOf("<item><title>Old</title>") + 30);
  const closed = closePartialFeed(cut);
  expect(closed).not.toBeNull();
  expect(parseFeed(closed ?? "", BASE).items.map((item) => item.title)).toEqual(["New"]);
});

test("a cut Atom feed is closed after its last whole entry", () => {
  const cut =
    '<feed xmlns="http://www.w3.org/2005/Atom"><title>Blog</title>' +
    '<entry><title>New</title><id>1</id><link href="https://blog.example/new"/><updated>2026-12-01T00:00:00Z</updated></entry>' +
    "<entry><title>Cut o";
  expect(parseFeed(closePartialFeed(cut) ?? "", BASE).items).toHaveLength(1);
});

test("a cut RSS 1.0 feed is closed with its own prefix", () => {
  const cut =
    '<rdf:RDF xmlns:rdf="http://www.w3.org/1999/02/22-rdf-syntax-ns#" xmlns="http://purl.org/rss/1.0/">' +
    "<channel><title>Blog</title></channel>" +
    "<item><title>New</title><link>https://blog.example/new</link></item><item><title>Cu";
  expect(closePartialFeed(cut)?.endsWith("</rdf:RDF>")).toBe(true);
});

test("nothing is returned when no whole entry was read or the format cannot be cut", () => {
  expect(closePartialFeed('<rss version="2.0"><channel><title>Blog</title><item><title>Cu')).toBeNull();
  expect(closePartialFeed('{"version":"https://jsonfeed.org/version/1.1","items":[{"id":"1"},{"id":')).toBeNull();
});
