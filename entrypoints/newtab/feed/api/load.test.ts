import { afterEach, expect, test, vi } from "vitest";

import { loadFeed } from "./load";

afterEach(() => vi.unstubAllGlobals());

function serve(body: string) {
  vi.stubGlobal(
    "fetch",
    vi.fn<typeof fetch>(
      async () => new Response(body, { status: 200, headers: { "content-type": "application/xml" } }),
    ),
  );
}

test("a feed far larger than needed still loads its newest posts", async () => {
  const item = (n: number) =>
    `<item><title>Post ${n}</title><link>https://blog.example/${n}</link><description>${"x".repeat(100_000)}</description></item>`;
  // Fifty posts of 100 KB each: five megabytes, more than what is read.
  const body = `<?xml version="1.0"?><rss version="2.0"><channel><title>Blog</title>${Array.from({ length: 50 }, (_, i) => item(i + 1)).join("")}</channel></rss>`;
  serve(body);
  const loaded = await loadFeed("https://blog.example/feed.xml");
  if (loaded.type !== "feed") throw new Error("expected a feed");
  expect(loaded.feed.items.length).toBeGreaterThan(5);
  expect(loaded.feed.items.length).toBeLessThan(50);
  expect(loaded.feed.items[0].title).toBe("Post 1");
});

test("a large page without any feed is still not a feed", async () => {
  serve(`<?xml version="1.0"?><data>${"<row>1</row>".repeat(400_000)}</data>`);
  await expect(loadFeed("https://blog.example/data.xml")).rejects.toMatchObject({ kind: "parse" });
});

test("a JSON feed too large to read whole is reported as too large", async () => {
  serve(
    `{"version":"https://jsonfeed.org/version/1.1","items":[${'{"id":"1","content_text":"x"},'.repeat(300_000)}{"id":"2"}]}`,
  );
  await expect(loadFeed("https://blog.example/feed.json")).rejects.toMatchObject({ kind: "tooLarge" });
});
