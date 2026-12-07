import { toast } from "@bolerish/ui/toast";
import { waitFor } from "@testing-library/react";
import { expect, test, vi } from "vitest";

import { browser } from "#imports";

import type { FeedSource } from "../lib/sources";
import { hideFeed, moveFeed, unfollowFeed } from "./feedActions";
import { moveFeeds, removeFeeds, showFeeds } from "./sourceActions";
import { feedCacheStorage, sourcesStorage } from "./store";
import type { FeedState } from "./types";

const feed = (bookmarkId: string): FeedSource => ({
  key: `https://${bookmarkId}.example/rss`,
  bookmarkId,
  url: `https://${bookmarkId}.example/rss`,
  title: bookmarkId,
  groupId: "20",
  disabled: false,
});

const failed = (error: FeedState["error"]): FeedState => ({
  fetchedAt: 1,
  error,
  feedUrl: null,
  etag: null,
  lastModified: null,
  items: [],
});

function failOnce(method: "move" | "remove", badId: string) {
  vi.spyOn(console, "error").mockImplementation(() => {});
  const notification = vi.spyOn(toast, "add");
  const call = vi.spyOn(browser.bookmarks, method).mockImplementation((async (id: string) => {
    if (id === badId) throw new Error("gone");
  }) as never);
  return { call, notification };
}

test("showing feeds turns them on and checks their non-RSS pages again", async () => {
  await sourcesStorage.setValue({ folderIds: ["20"], disabled: ["a", "b", "c"] });
  await feedCacheStorage.setValue({
    a: failed("parse"),
    b: failed("network"),
    c: failed("parse"),
  });

  showFeeds(["a", "b"], true);

  await waitFor(async () => expect((await sourcesStorage.getValue()).disabled).toEqual(["c"]));
  await waitFor(async () => expect(Object.keys(await feedCacheStorage.getValue())).toEqual(["b", "c"]));
});

test("hiding feeds turns them off once each and keeps what was loaded", async () => {
  await sourcesStorage.setValue({ folderIds: ["20"], disabled: ["a", "c"] });
  const cache = { a: failed("parse"), b: failed("parse") };
  await feedCacheStorage.setValue(cache);

  showFeeds(["a", "b"], false);

  await waitFor(async () => expect((await sourcesStorage.getValue()).disabled).toEqual(["c", "a", "b"]));
  expect(await feedCacheStorage.getValue()).toEqual(cache);
});

test("hiding one feed from a post turns it off once and keeps what was loaded", async () => {
  await sourcesStorage.setValue({ folderIds: ["20"], disabled: ["a", "c"] });
  const cache = { a: failed("parse") };
  await feedCacheStorage.setValue(cache);

  await hideFeed("a");

  expect((await sourcesStorage.getValue()).disabled).toEqual(["c", "a"]);
  expect(await feedCacheStorage.getValue()).toEqual(cache);
});

test("removing feeds deletes every bookmark and reports one that fails", async () => {
  const { call, notification } = failOnce("remove", "22");

  removeFeeds([feed("21"), feed("22"), feed("23")]);

  await waitFor(() => expect(call.mock.calls.map(([id]) => id)).toEqual(["21", "22", "23"]));
  await waitFor(() => expect(notification).toHaveBeenCalledWith(expect.objectContaining({ type: "error" })));
});

test("unfollowing a feed deletes its bookmark and reports a failure instead of rejecting", async () => {
  const { call, notification } = failOnce("remove", "21");

  await expect(unfollowFeed(feed("21"))).resolves.toBeUndefined();

  expect(call).toHaveBeenCalledWith("21");
  expect(notification).toHaveBeenCalledWith(expect.objectContaining({ type: "error" }));
});

test("moving feeds settles after every bookmark moved and reports one that fails", async () => {
  const { call, notification } = failOnce("move", "22");

  await expect(moveFeeds([feed("21"), feed("22"), feed("23")], "30")).resolves.toBeUndefined();

  expect(call.mock.calls).toEqual([
    ["21", { parentId: "30" }],
    ["22", { parentId: "30" }],
    ["23", { parentId: "30" }],
  ]);
  expect(notification).toHaveBeenCalledWith(expect.objectContaining({ type: "error" }));
});

test("moving one feed moves its bookmark and reports a failure instead of rejecting", async () => {
  const { call, notification } = failOnce("move", "21");

  await expect(moveFeed(feed("21"), "30")).resolves.toBeUndefined();

  expect(call).toHaveBeenCalledWith("21", { parentId: "30" });
  expect(notification).toHaveBeenCalledWith(expect.objectContaining({ type: "error" }));
});
