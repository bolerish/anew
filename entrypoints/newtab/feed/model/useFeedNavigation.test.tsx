import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, expect, test } from "vitest";

import { useFeedNavigation } from "./useFeedNavigation";

afterEach(cleanup);

function Reader() {
  useFeedNavigation();
  return (
    <>
      <input aria-label="search" />
      <nav data-feed-sidebar="">
        <button type="button">All</button>
        <button type="button" aria-current="true">
          Dev
        </button>
      </nav>
      {["First", "Second"].map((title) => (
        <article key={title}>
          <button type="button">{`${title} menu`}</button>
          <a href="#post" data-feed-post="">
            {title}
          </a>
        </article>
      ))}
    </>
  );
}

const press = (key: string) => fireEvent.keyDown(document.activeElement!, { key });
const focused = () => document.activeElement?.textContent;

test("up and down move through the posts and stop at the ends", () => {
  render(<Reader />);
  press("ArrowDown");
  expect(focused()).toBe("First");
  press("ArrowDown");
  press("ArrowDown");
  expect(focused()).toBe("Second");
  press("ArrowUp");
  expect(focused()).toBe("First");

  screen.getByRole("button", { name: "Second menu" }).focus();
  press("ArrowUp");
  expect(focused()).toBe("First");
});

test("left and right go between the posts and the chosen folder", () => {
  render(<Reader />);
  press("ArrowDown");
  press("ArrowLeft");
  expect(focused()).toBe("Dev");
  press("ArrowUp");
  expect(focused()).toBe("All");
  press("ArrowRight");
  expect(focused()).toBe("First");
});

test("arrows stay with a text field", () => {
  render(<Reader />);
  const search = screen.getByRole("textbox", { name: "search" });
  search.focus();
  expect(press("ArrowDown")).toBe(true);
  expect(document.activeElement).toBe(search);
});
