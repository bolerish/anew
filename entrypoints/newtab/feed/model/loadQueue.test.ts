import { expect, test } from "vitest";

import type { ServerState } from "../api/load";
import { loadInQueue } from "./loadQueue";

type Control = { state: (state: ServerState) => void; finish: () => void; fail: (error: Error) => void };

/** A queue over `host/name` feeds, whose servers answer only when the test says so. */
function queue(...feeds: string[]) {
  const started: string[] = [];
  const controls = new Map<string, Control>();
  const done = loadInQueue(
    feeds,
    (feed) => feed.split("/")[0]!,
    (feed, state) => {
      started.push(feed);
      return new Promise<void>((finish, fail) => controls.set(feed, { state, finish, fail }));
    },
  );
  const settle = () => new Promise((resolve) => setTimeout(resolve));
  const control = (feed: string) => controls.get(feed)!;
  return {
    started,
    done,
    fail: (feed: string) => control(feed).fail(new Error("broken")),
    silent: (...names: string[]) => names.forEach((feed) => control(feed).state("silent")),
    answer: (...names: string[]) => names.forEach((feed) => control(feed).state("answered")),
    finish: (...names: string[]) => {
      names.forEach((feed) => control(feed).finish());
      return settle();
    },
  };
}
const names = (count: number, host?: string) => Array.from({ length: count }, (_, i) => `${host ?? `host${i}`}/${i}`);

test("loads four feeds at a time, and the next when one is done", async () => {
  const feeds = names(6);
  const { started, answer, finish } = queue(...feeds);
  answer(feeds[1]!);
  expect(started).toEqual(feeds.slice(0, 4));
  await finish(feeds[1]!);
  expect(started).toEqual(feeds.slice(0, 5));
});

test("four silent servers do not hold up the others, and are still waited for", async () => {
  const feeds = names(9);
  const { started, silent, answer, finish, done } = queue(...feeds);
  silent(...feeds.slice(0, 4));
  expect(started).toEqual(feeds.slice(0, 5));
  // The connection works, so the silent ones give up all their places.
  answer(feeds[4]!);
  expect(started).toEqual(feeds.slice(0, 8));
  await finish(...feeds.slice(4, 8));
  await finish(feeds[8]!);

  let isDone = false;
  void done.then(() => (isDone = true));
  await finish(...feeds.slice(0, 3));
  expect(isDone).toBe(false);
  await finish(feeds[3]!);
  expect(isDone).toBe(true);
});

test("on a slow connection, late answers keep their places and few feeds are loaded at a time", async () => {
  const feeds = names(12);
  const { started, silent, answer, finish } = queue(...feeds);
  silent(...feeds.slice(0, 4));
  answer(...feeds.slice(0, 4));
  silent(feeds[4]!);
  answer(feeds[4]!);
  expect(started).toEqual(feeds.slice(0, 5));
  await finish(feeds[0]!);
  expect(started).toEqual(feeds.slice(0, 5));
  await finish(feeds[1]!);
  expect(started).toEqual(feeds.slice(0, 6));
});

test("a silent server never has more than four requests open, and the others go first", async () => {
  const slow = names(6, "slow");
  const { started, silent, answer, finish } = queue(...slow, "other/a", "other/b");
  silent(...slow.slice(0, 4));
  answer("other/a");
  expect(started).toEqual([...slow.slice(0, 4), "other/a", "other/b"]);
  await finish(slow[0]!);
  expect(started.slice(6)).toEqual([slow[4]]);
});

test("ends at once without feeds, and reports a failed load", async () => {
  await queue().done;
  const { done, fail } = queue("a/1", "b/2");
  fail("a/1");
  await expect(done).rejects.toThrow("broken");
});
