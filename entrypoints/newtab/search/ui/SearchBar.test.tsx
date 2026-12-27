import { act, render, fireEvent, waitFor } from "@testing-library/react";
import { useState } from "react";
import { beforeEach, expect, test, vi } from "vitest";
import type { BookmarkItem } from "~newtab/bookmark/model/types";

import { SearchBar } from "./SearchBar";
vi.mock("./EngineSelect", () => ({ EngineSelect: () => null }));

const bookmarks = Array.from({ length: 130 }, (_, index): BookmarkItem => ({
  id: `${index}`,
  parentId: "1",
  title: `react ${index}`,
  url: `https://example.com/${index}`,
}));
let scrollNearEnd: () => void;

beforeEach(() => {
  vi.stubGlobal(
    "IntersectionObserver",
    class {
      constructor(report: (entries: { isIntersecting: boolean }[]) => void) {
        scrollNearEnd = () => report([{ isIntersecting: true }]);
      }
      observe() {}
      disconnect() {}
    },
  );
});

function renderSearch() {
  function Search() {
    const [value, setValue] = useState("");
    const results = bookmarks.filter((bookmark) => bookmark.title.includes(value));
    return <SearchBar value={value} onValueChange={setValue} results={results} onSearch={async () => {}} />;
  }
  const view = render(<Search />);
  const input = view.getByRole("combobox") as HTMLInputElement;
  const type = (value: string) => fireEvent.input(input, { target: { value }, inputType: "insertText" });
  const options = () => view.queryAllByRole("option");
  const highlighted = () => document.getElementById(input.getAttribute("aria-activedescendant") ?? "");
  input.focus();
  return { input, type, options, highlighted };
}

test("the first letter mounts a bounded number of results, and scrolling reaches all of them in order", async () => {
  const { type, options } = renderSearch();
  type("r");
  await waitFor(() => expect(options()).toHaveLength(50));
  expect(options()[49].getAttribute("aria-posinset")).toBe("50");
  expect(options()[49].getAttribute("aria-setsize")).toBe("130");

  act(() => scrollNearEnd());
  expect(options()).toHaveLength(100);
  act(() => scrollNearEnd());
  expect(options().map((option) => option.textContent)).toEqual(bookmarks.map(({ title, url }) => `${title}${url}`));

  type("re");
  await waitFor(() => expect(options()).toHaveLength(50));
});

test("the arrow keys reach every result, down one by one and up from the field to the last", async () => {
  const { input, type, options, highlighted } = renderSearch();
  type("r");
  await waitFor(() => expect(options()).toHaveLength(50));
  for (const { title } of bookmarks) {
    fireEvent.keyDown(input, { key: "ArrowDown" });
    expect(highlighted()?.textContent).toContain(`${title}http`);
  }

  type("re");
  await waitFor(() => expect(options()).toHaveLength(50));
  expect(highlighted()).toBeNull();
  fireEvent.keyDown(input, { key: "ArrowUp" });
  expect(highlighted()?.textContent).toContain("react 129http");
});

test("typing submits web search; Escape clears and blurs; IME Enter does not submit", async () => {
  const search = vi.fn<() => Promise<void>>(async () => {});
  function Search() {
    const [value, setValue] = useState("");
    return <SearchBar value={value} onValueChange={setValue} results={[]} onSearch={search} />;
  }
  const { getByRole } = render(<Search />);
  const input = getByRole("combobox") as HTMLInputElement;
  fireEvent.change(input, { target: { value: "검색" } });
  input.focus();
  fireEvent.keyDown(input, { key: "Enter", isComposing: true });
  expect(search).not.toHaveBeenCalled();
  fireEvent.keyDown(input, { key: "Enter" });
  expect(search).toHaveBeenCalledOnce();
  fireEvent.keyDown(input, { key: "Escape" });
  await waitFor(() => expect(input.value).toBe(""));
  expect(document.activeElement).not.toBe(input);
});
