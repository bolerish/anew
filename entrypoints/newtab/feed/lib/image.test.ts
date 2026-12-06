import { expect, test } from "vitest";

import { isGif } from "./image";

test("a GIF is found by the end of the path, whatever the case or the query", () => {
  expect(isGif("https://x.example/a/b.gif")).toBe(true);
  expect(isGif("https://x.example/a/B.GIF?w=300&v=2")).toBe(true);
  expect(isGif("https://x.example/a/b.gif.png")).toBe(false);
  expect(isGif("https://x.example/gif/b.jpg")).toBe(false);
  expect(isGif("not an address")).toBe(false);
});
