import { act, renderHook, waitFor } from "@testing-library/react";
import type { FormEvent } from "react";
import { expect, test, vi } from "vitest";

import { browser } from "#imports";

import { useAddFeed } from "./useAddFeed";

const RSS = `<rss version="2.0"><channel><title>Blog feed</title><item><title>Post</title><link>https://blog.example/p</link></item></channel></rss>`;
const page = (...hrefs: string[]) =>
  `<!doctype html><html><head>${hrefs.map((href) => `<link rel="alternate" type="application/rss+xml" href="${href}">`).join("")}</head></html>`;
const submitted = { preventDefault() {} } as FormEvent<HTMLFormElement>;

function serve(pages: Record<string, string>, allowed: readonly string[]) {
  vi.spyOn(browser.permissions, "request").mockResolvedValue(true as never);
  vi.spyOn(browser.permissions, "contains").mockImplementation((async ({ origins }: { origins: string[] }) =>
    origins.every((origin) => allowed.includes(origin))) as never);
  vi.spyOn(browser.bookmarks, "getChildren").mockResolvedValue([] as never);
  vi.spyOn(browser.bookmarks, "getTree").mockResolvedValue([] as never);
  const create = vi.spyOn(browser.bookmarks, "create").mockResolvedValue({ id: "99", title: "" } as never);
  vi.stubGlobal(
    "fetch",
    vi.fn<typeof fetch>(
      async (input) => new Response(pages[String(input)] ?? "", { status: String(input) in pages ? 200 : 404 }),
    ),
  );
  return create;
}

test("a site page is saved as the first feed it lists on a site that is allowed", async () => {
  const create = serve(
    {
      "https://blog.example/": page("https://denied.example/feed.xml", "https://blog.example/feed.xml"),
      "https://blog.example/feed.xml": RSS,
    },
    ["https://blog.example/*"],
  );
  const finish = vi.fn<() => void>();
  const { result } = renderHook(() => useAddFeed());

  act(() => result.current.submit(submitted, "blog.example", "20", finish));

  await waitFor(() => expect(finish).toHaveBeenCalled());
  expect(create).toHaveBeenCalledWith({ parentId: "20", title: "Blog feed", url: "https://blog.example/feed.xml" });
});

test("a site page whose feeds are all on sites not allowed offers them to choose", async () => {
  const create = serve({ "https://blog.example/": page("https://a.example/feed.xml", "https://b.example/feed.xml") }, [
    "https://blog.example/*",
  ]);
  const { result } = renderHook(() => useAddFeed());

  act(() => result.current.submit(submitted, "https://blog.example/", "20", () => {}));

  await waitFor(() =>
    expect(result.current.state).toEqual({
      status: "choose",
      candidates: ["https://a.example/feed.xml", "https://b.example/feed.xml"],
    }),
  );
  expect(create).not.toHaveBeenCalled();
});

test("a site page whose allowed feed turns out not to be RSS offers its feeds to choose", async () => {
  const create = serve(
    {
      "https://blog.example/": page("https://blog.example/feed.xml"),
      "https://blog.example/feed.xml": page("https://blog.example/other.xml"),
    },
    ["https://blog.example/*"],
  );
  const { result } = renderHook(() => useAddFeed());

  act(() => result.current.submit(submitted, "https://blog.example/", "20", () => {}));

  await waitFor(() =>
    expect(result.current.state).toEqual({ status: "choose", candidates: ["https://blog.example/feed.xml"] }),
  );
  expect(create).not.toHaveBeenCalled();
});

test("an address that cannot be reached says so", async () => {
  serve({}, ["https://blog.example/*"]);
  const { result } = renderHook(() => useAddFeed());

  act(() => result.current.submit(submitted, "https://blog.example/rss", "20", () => {}));

  await waitFor(() => expect(result.current.state).toEqual({ status: "failed", problem: "unreachable" }));
});
