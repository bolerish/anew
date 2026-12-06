import { expect, test } from "vitest";

import { isRead, markRead, pruneRead, unmarkRead } from "./read";

test("marking is idempotent and returns the same state when nothing changed", () => {
  const first = markRead({}, [{ feedId: "f", itemId: "1" }]);
  expect(isRead(first, "f", "1")).toBe(true);
  expect(markRead(first, [{ feedId: "f", itemId: "1" }])).toBe(first);
});

test("pruning drops items and feeds that are no longer cached", () => {
  const item = (id: string) => ({ id, title: id, url: "https://x.example", summary: "", image: null, publishedAt: 0 });
  const cache = { f: { fetchedAt: 0, error: null, feedUrl: null, etag: null, lastModified: null, items: [item("1")] } };
  expect(pruneRead({ f: ["1", "2"], gone: ["9"] }, cache)).toEqual({ f: ["1"] });
});

test("unmarking brings posts back as unread and drops feeds with nothing left", () => {
  const marked = markRead({}, [
    { feedId: "f", itemId: "1" },
    { feedId: "f", itemId: "2" },
    { feedId: "g", itemId: "9" },
  ]);
  const undone = unmarkRead(marked, [
    { feedId: "f", itemId: "1" },
    { feedId: "g", itemId: "9" },
  ]);
  expect(undone).toEqual({ f: ["2"] });
  expect(unmarkRead(undone, [{ feedId: "f", itemId: "1" }])).toBe(undone);
});
