import { Toaster, toast } from "@bolerish/ui/toast";
import { act, cleanup, fireEvent, render, waitFor, within } from "@testing-library/react";
import { afterEach, beforeEach, expect, test, vi } from "vitest";
import type { BookmarkTreeNode } from "~newtab/bookmark/model/types";
import { preferenceDefaults, preferenceStorage } from "~shared/lib/preferences";

import { browser } from "#imports";

import { normalizeFeedUrl } from "../lib/sources";
import { feedCacheStorage, sourcesStorage } from "../model/store";
import { viewedFolderStorage } from "../model/viewedFolder";
import { FeedPage } from "./FeedPage";

const bookmarks = vi.hoisted(() => ({ tree: [] as unknown[] }));
// The fake browser has no bookmark events, so the page reads the tree the test sets.
vi.mock("~newtab/bookmark/model/useTree", () => ({
  useTree: () => ({ bookmarkTree: bookmarks.tree, loadBookmarks: async () => {} }),
}));

const refreshes = vi.hoisted(() => [] as Promise<void>[]);
// A refresh outlives the page that started it. Each test waits for its own, so they do not write into the next test's storage.
vi.mock("../model/refresh", async (importOriginal) => {
  const actual = await importOriginal<typeof import("../model/refresh")>();
  return {
    ...actual,
    refreshFeeds: (force?: boolean) => {
      const running = actual.refreshFeeds(force);
      refreshes.push(running);
      return running;
    },
  };
});
afterEach(async () => {
  cleanup();
  // A click's pending work, such as asking for access, starts its refresh a moment after the test is done.
  await new Promise((resolve) => setTimeout(resolve));
  await Promise.allSettled(refreshes.splice(0));
});

const RSS = `<?xml version="1.0"?>
<rss version="2.0" xmlns:media="http://search.yahoo.com/mrss/"><channel>
  <title>Example Blog</title><link>https://blog.example/</link>
  <item><title>Hero post</title><link>https://blog.example/hero</link>
    <description>With a picture</description>
    <media:content url="https://blog.example/hero.jpg" medium="image"/></item>
  <item><title>Text post</title><link>https://blog.example/text</link><description>No picture</description></item>
</channel></rss>`;

const mark = (id: string, title: string, url: string): BookmarkTreeNode => ({ id, title, url });
const folder = (id: string, title: string, children: BookmarkTreeNode[]): BookmarkTreeNode => ({ id, title, children });
const treeOf = (...folders: BookmarkTreeNode[]): BookmarkTreeNode[] => [
  folder("0", "", [folder("1", "Bookmarks bar", folders)]),
];

beforeEach(() => {
  Object.defineProperty(Element.prototype, "getAnimations", { configurable: true, value: () => [] });
});

function showBookmarks(tree: BookmarkTreeNode[]) {
  bookmarks.tree = tree;
  vi.spyOn(browser.bookmarks, "getTree").mockResolvedValue(tree as never);
}
function allowAccess(granted: boolean) {
  // The fake browser has no permission events either.
  for (const event of [browser.permissions.onAdded, browser.permissions.onRemoved]) {
    vi.spyOn(event, "addListener").mockImplementation(() => {});
    vi.spyOn(event, "removeListener").mockImplementation(() => {});
  }
  const request = vi.spyOn(browser.permissions, "request").mockResolvedValue(granted as never);
  vi.spyOn(browser.permissions, "contains").mockResolvedValue(granted as never);
  return request;
}
const fresh = { fetchedAt: Date.now(), error: null, feedUrl: null, etag: null, lastModified: null };

test("choosing a folder turns its bookmarks into posts, with a hero image when the post has one", async () => {
  allowAccess(true);
  showBookmarks(treeOf(folder("20", "Reading", [mark("21", "Example Blog", "https://blog.example/rss")])));
  vi.stubGlobal(
    "fetch",
    vi.fn<typeof fetch>(async () => new Response(RSS)),
  );
  const { findByRole, findByText, container } = render(<FeedPage />);

  fireEvent.click(await findByRole("button", { name: "Choose folders" }));
  fireEvent.click(await findByRole("checkbox", { name: "Reading" }));

  expect(await findByText("Hero post", {}, { timeout: 3000 })).toBeTruthy();
  expect((await sourcesStorage.getValue()).folderIds).toEqual(["20"]);
  const images = [...container.ownerDocument.querySelectorAll("article img")];
  expect(images.map((image) => image.getAttribute("src"))).toEqual(["https://blog.example/hero.jpg"]);
  expect(images[0]?.getAttribute("referrerpolicy")).toBe("no-referrer");
});

test("the first time, a folder called RSS is suggested, and the reader's later choice is kept", async () => {
  allowAccess(true);
  showBookmarks(treeOf(folder("20", "RSS", [mark("21", "Example Blog", "https://blog.example/rss")])));
  vi.stubGlobal(
    "fetch",
    vi.fn<typeof fetch>(async () => new Response(RSS)),
  );
  const { findByText } = render(<FeedPage />);

  expect(await findByText("Hero post", {}, { timeout: 3000 })).toBeTruthy();
  await waitFor(async () => expect((await sourcesStorage.getValue()).folderIds).toEqual(["20"]));
});

test("sites that were not allowed yet are listed in a banner that allows them all at once", async () => {
  const request = allowAccess(false);
  showBookmarks(
    treeOf(
      folder("20", "RSS", [
        mark("21", "A", "https://a.example/rss"),
        mark("22", "B", "https://b.example/rss"),
        mark("23", "A2", "https://a.example/other"),
      ]),
    ),
  );
  await sourcesStorage.setValue({ folderIds: ["20"], disabled: [] });
  vi.stubGlobal("fetch", vi.fn<typeof fetch>());
  const { findByText, getByRole } = render(<FeedPage />);

  expect(await findByText("Access is needed for 2 sites")).toBeTruthy();
  fireEvent.click(getByRole("button", { name: "Allow" }));
  await waitFor(() =>
    expect(request).toHaveBeenCalledWith({ origins: ["https://a.example/*", "https://b.example/*"] }),
  );
});

test("the banner also asks for the site a feed was found on", async () => {
  const request = allowAccess(false);
  showBookmarks(treeOf(folder("20", "RSS", [mark("21", "Blog", "https://blog.example/")])));
  await sourcesStorage.setValue({ folderIds: ["20"], disabled: [] });
  await feedCacheStorage.setValue({
    [normalizeFeedUrl("https://blog.example/")]: {
      ...fresh,
      error: "permission",
      feedUrl: "https://feeds.example.net/blog.xml",
      items: [],
    },
  });
  vi.stubGlobal("fetch", vi.fn<typeof fetch>());
  const { findByText, getByRole } = render(<FeedPage />);

  expect(await findByText("Access is needed for 2 sites")).toBeTruthy();
  fireEvent.click(getByRole("button", { name: "Allow" }));
  await waitFor(() =>
    expect(request).toHaveBeenCalledWith({ origins: ["https://blog.example/*", "https://feeds.example.net/*"] }),
  );
});

test("adding an RSS saves it as a bookmark in the chosen folder", async () => {
  allowAccess(true);
  showBookmarks(treeOf(folder("20", "RSS", [mark("21", "Existing", "https://existing.example/rss")])));
  await sourcesStorage.setValue({ folderIds: ["20"], disabled: [] });
  await feedCacheStorage.setValue({ [normalizeFeedUrl("https://existing.example/rss")]: { ...fresh, items: [] } });
  vi.spyOn(browser.bookmarks, "getChildren").mockResolvedValue([] as never);
  const create = vi.spyOn(browser.bookmarks, "create").mockResolvedValue({ id: "99", title: "" } as never);
  vi.stubGlobal(
    "fetch",
    vi.fn<typeof fetch>(async () => new Response(RSS)),
  );
  const { findByRole, findByLabelText, getByRole } = render(<FeedPage />);

  fireEvent.click(await findByRole("button", { name: "Add folder" }));
  fireEvent.click(await findByRole("button", { name: "Add RSS" }));
  fireEvent.change(await findByLabelText("RSS or site address"), { target: { value: "https://blog.example/rss" } });
  fireEvent.click(getByRole("button", { name: "Save" }));

  await waitFor(() =>
    expect(create).toHaveBeenCalledWith({ parentId: "20", title: "Example Blog", url: "https://blog.example/rss" }),
  );
});

test("declining site access adds nothing", async () => {
  allowAccess(false);
  showBookmarks(treeOf(folder("20", "RSS", [mark("21", "Existing", "https://existing.example/rss")])));
  await sourcesStorage.setValue({ folderIds: ["20"], disabled: [] });
  const create = vi.spyOn(browser.bookmarks, "create");
  const fetchFeed = vi.fn<typeof fetch>();
  vi.stubGlobal("fetch", fetchFeed);
  const { findByRole, findByLabelText, findByText, getByRole } = render(<FeedPage />);

  fireEvent.click(await findByRole("button", { name: "Add folder" }));
  fireEvent.click(await findByRole("button", { name: "Add RSS" }));
  fireEvent.change(await findByLabelText("RSS or site address"), { target: { value: "blog.example" } });
  fireEvent.click(getByRole("button", { name: "Save" }));

  expect(await findByText("Allow access to this site to load its RSS.")).toBeTruthy();
  expect(create).not.toHaveBeenCalled();
});

test("adding an RSS that cannot be read says why", async () => {
  allowAccess(true);
  showBookmarks(treeOf(folder("20", "RSS", [mark("21", "Existing", "https://existing.example/rss")])));
  await sourcesStorage.setValue({ folderIds: ["20"], disabled: [] });
  await feedCacheStorage.setValue({ [normalizeFeedUrl("https://existing.example/rss")]: { ...fresh, items: [] } });
  vi.spyOn(browser.bookmarks, "getChildren").mockResolvedValue([] as never);
  const create = vi.spyOn(browser.bookmarks, "create").mockResolvedValue({ id: "99", title: "" } as never);
  const fetchMock = vi.fn<typeof fetch>();
  vi.stubGlobal("fetch", fetchMock);
  const { findByRole, findByLabelText, findByText, getByRole } = render(<FeedPage />);

  fireEvent.click(await findByRole("button", { name: "Add folder" }));
  fireEvent.click(await findByRole("button", { name: "Add RSS" }));
  const address = await findByLabelText("RSS or site address");
  const submit = () => fireEvent.click(getByRole("button", { name: "Save" }));

  fetchMock.mockRejectedValue(new TypeError("offline"));
  fireEvent.change(address, { target: { value: "https://down.example/rss" } });
  submit();
  expect(await findByText("Could not reach this address. Check it and try again.")).toBeTruthy();

  const big = `{"version":"https://jsonfeed.org/version/1.1","items":[${'{"id":"1","content_text":"x"},'.repeat(300_000)}{"id":"2"}]}`;
  fetchMock.mockImplementation(async () => new Response(big));
  fireEvent.change(address, { target: { value: "https://big.example/feed.json" } });
  submit();
  expect(await findByText("This RSS is too large to read.")).toBeTruthy();

  fetchMock.mockImplementation(async () => new Response("<html><body>No feeds here</body></html>"));
  fireEvent.change(address, { target: { value: "https://plain.example/" } });
  submit();
  expect(await findByText("Could not find RSS at this address.")).toBeTruthy();
  expect(create).not.toHaveBeenCalled();
});

test("the panel opens on a chosen folder, previews others before they are chosen, and remembers the last one viewed", async () => {
  allowAccess(true);
  showBookmarks(
    treeOf(
      folder("20", "RSS", [mark("21", "Feed A", "https://a.example/rss")]),
      folder("30", "Work", [mark("31", "Docs", "https://docs.example/"), mark("32", "Wiki", "https://wiki.example/")]),
    ),
  );
  await sourcesStorage.setValue({ folderIds: ["20"], disabled: [] });
  await feedCacheStorage.setValue({ [normalizeFeedUrl("https://a.example/rss")]: { ...fresh, items: [] } });
  const first = render(<FeedPage />);

  fireEvent.click(await first.findByRole("button", { name: "Add folder" }));
  fireEvent.click(await first.findByRole("switch", { name: "Show in feed: Feed A" }));
  await waitFor(async () => expect((await sourcesStorage.getValue()).disabled).toEqual(["https://a.example/rss"]));

  fireEvent.click(first.getByRole("button", { name: "Work" }));
  expect(await first.findByText("Docs")).toBeTruthy();
  expect(first.getByText("Wiki")).toBeTruthy();
  expect(first.queryByRole("switch", { name: "Show in feed: Docs" })).toBeNull();
  expect((await sourcesStorage.getValue()).folderIds).toEqual(["20"]);
  first.unmount();

  const second = render(<FeedPage />);
  fireEvent.click(await second.findByRole("button", { name: "Add folder" }));
  expect(await second.findByText("Docs")).toBeTruthy();
  fireEvent.click(second.getByRole("checkbox", { name: "Work" }));
  await waitFor(async () => expect((await sourcesStorage.getValue()).folderIds).toEqual(["20", "30"]));
  expect(await second.findByRole("switch", { name: "Show in feed: Docs" })).toBeTruthy();

  fireEvent.click(second.getByRole("checkbox", { name: "RSS" }));
  await waitFor(async () => expect((await sourcesStorage.getValue()).folderIds).toEqual(["30"]));
});

test("a single chosen folder is still listed under Unread, and an empty view is centered in an Empty", async () => {
  allowAccess(true);
  showBookmarks(treeOf(folder("20", "RSS", [mark("21", "Feed A", "https://a.example/rss")])));
  await sourcesStorage.setValue({ folderIds: ["20"], disabled: [] });
  await feedCacheStorage.setValue({
    [normalizeFeedUrl("https://a.example/rss")]: {
      ...fresh,
      items: [
        { id: "1", title: "Only post", url: "https://x.example/1", summary: "", image: null, publishedAt: Date.now() },
      ],
    },
  });
  const { findByRole, findByText, getByRole } = render(<FeedPage />);

  expect(await findByRole("button", { name: "RSS (1)" })).toBeTruthy();
  fireEvent.click(getByRole("button", { name: "Unread" }));
  fireEvent.click(getByRole("checkbox", { name: "Select all posts" }));
  fireEvent.click(getByRole("button", { name: "Mark as read" }));
  // The filter stays on, so the empty list says why it is empty.
  expect(await findByRole("heading", { name: "No unread posts." })).toBeTruthy();

  // Switched off, the filter can be switched on again, and says there is nothing unread.
  fireEvent.click(getByRole("button", { name: "Unread" }));
  expect(await findByText("Only post")).toBeTruthy();
  expect(getByRole("button", { name: "Unread" }).hasAttribute("disabled")).toBe(false);
  fireEvent.click(getByRole("button", { name: "Unread" }));
  expect(await findByRole("heading", { name: "No unread posts." })).toBeTruthy();
});

async function seedOnePost() {
  allowAccess(true);
  showBookmarks(
    treeOf(
      folder("20", "News", [mark("21", "Feed A", "https://a.example/rss")]),
      folder("30", "Dev", [mark("31", "Feed B", "https://b.example/rss")]),
    ),
  );
  await sourcesStorage.setValue({ folderIds: ["20", "30"], disabled: [] });
  await feedCacheStorage.setValue({
    [normalizeFeedUrl("https://a.example/rss")]: {
      ...fresh,
      items: [
        { id: "1", title: "Only post", url: "https://x.example/1", summary: "", image: null, publishedAt: Date.now() },
      ],
    },
    [normalizeFeedUrl("https://b.example/rss")]: { ...fresh, items: [] },
  });
}

test("with no folder chosen the sidebar still has All and a way to add one, and the pane explains the empty page", async () => {
  allowAccess(true);
  showBookmarks(treeOf(folder("20", "Reading", [mark("21", "Feed A", "https://a.example/rss")])));
  const { findByRole, findByText } = render(<FeedPage />);

  expect(await findByRole("button", { name: "All" })).toBeTruthy();
  expect(await findByRole("button", { name: "Add folder" })).toBeTruthy();
  expect(await findByText("Choose an RSS folder")).toBeTruthy();
});

test("a post's menu marks it read or unread", async () => {
  await seedOnePost();
  const { findByRole, findByText } = render(<FeedPage />);

  fireEvent.click(await findByRole("button", { name: "Post actions: Only post" }));
  fireEvent.click(await findByRole("menuitem", { name: "Mark as read" }));
  await waitFor(async () =>
    expect((await findByText("Only post")).closest("article")?.hasAttribute("data-read")).toBe(true),
  );

  fireEvent.click(await findByRole("button", { name: "Post actions: Only post" }));
  fireEvent.click(await findByRole("menuitem", { name: "Mark as unread" }));
  await waitFor(async () =>
    expect((await findByText("Only post")).closest("article")?.hasAttribute("data-read")).toBe(false),
  );
});

test("a post's menu turns off its RSS, and the RSS is switched off in the folder panel's data", async () => {
  await seedOnePost();
  const { findByRole, queryByText } = render(<FeedPage />);

  fireEvent.click(await findByRole("button", { name: "Post actions: Only post" }));
  fireEvent.click(await findByRole("menuitem", { name: "Turn off this RSS" }));
  await waitFor(async () => expect((await sourcesStorage.getValue()).disabled).toEqual(["https://a.example/rss"]));
  await waitFor(() => expect(queryByText("Only post")).toBeNull());
});

test("a post's menu moves its RSS to another chosen folder", async () => {
  await seedOnePost();
  const move = vi.spyOn(browser.bookmarks, "move").mockResolvedValue({ id: "21", title: "" } as never);
  const { findByRole } = render(<FeedPage />);

  fireEvent.click(await findByRole("button", { name: "Post actions: Only post" }));
  fireEvent.click(await findByRole("menuitem", { name: "Move to folder" }));
  fireEvent.click(await findByRole("menuitem", { name: "Dev" }));
  await waitFor(() => expect(move).toHaveBeenCalledWith("21", { parentId: "30" }));
});

test("the folders dialog moves the checked RSS to any folder", async () => {
  allowAccess(true);
  showBookmarks(
    treeOf(
      folder("20", "RSS", [
        mark("21", "Feed A", "https://a.example/rss"),
        mark("22", "Feed B", "https://b.example/rss"),
        mark("23", "Feed C", "https://c.example/rss"),
      ]),
      folder("30", "Work", []),
      folder("40", "Dev", [folder("45", "Tools", [])]),
    ),
  );
  await sourcesStorage.setValue({ folderIds: ["20"], disabled: [] });
  const move = vi.spyOn(browser.bookmarks, "move").mockResolvedValue({ id: "21", title: "" } as never);
  const { findByRole, getByRole, findByText, queryByRole } = render(<FeedPage />);

  fireEvent.click(await findByRole("button", { name: "Add folder" }));
  expect(queryByRole("button", { name: "Move to folder" })).toBeNull();
  fireEvent.click(await findByRole("checkbox", { name: "Select: Feed A" }));
  fireEvent.click(getByRole("checkbox", { name: "Select: Feed C" }));
  expect(await findByText("2 selected")).toBeTruthy();

  fireEvent.click(getByRole("button", { name: "Move to folder" }));
  // Any folder is a choice, nested ones included, except the one the RSS are already in.
  expect(queryByRole("menuitem", { name: "RSS" })).toBeNull();
  expect(getByRole("menuitem", { name: "Tools" })).toBeTruthy();
  fireEvent.click(getByRole("menuitem", { name: "Work" }));
  await waitFor(() =>
    expect(move.mock.calls.map(([id, target]) => [id, target]).toSorted()).toEqual([
      ["21", { parentId: "30" }],
      ["23", { parentId: "30" }],
    ]),
  );
  await waitFor(() => expect(queryByRole("button", { name: "Move to folder" })).toBeNull());
});

test("unfollowing deletes the bookmark only after it is confirmed", async () => {
  await seedOnePost();
  const remove = vi.spyOn(browser.bookmarks, "remove").mockResolvedValue(undefined as never);
  const { findByRole, getByRole } = render(<FeedPage />);

  fireEvent.click(await findByRole("button", { name: "Post actions: Only post" }));
  fireEvent.click(await findByRole("menuitem", { name: "Unfollow" }));
  expect(await findByRole("alertdialog")).toBeTruthy();
  expect(remove).not.toHaveBeenCalled();

  fireEvent.click(getByRole("button", { name: "Cancel" }));
  await waitFor(() => expect(document.querySelector('[role="alertdialog"]')).toBeNull());
  expect(remove).not.toHaveBeenCalled();

  fireEvent.click(await findByRole("button", { name: "Post actions: Only post" }));
  fireEvent.click(await findByRole("menuitem", { name: "Unfollow" }));
  fireEvent.click(await findByRole("button", { name: "Unfollow" }));
  await waitFor(() => expect(remove).toHaveBeenCalledWith("21"));
});

test("the line above the posts has a select-all checkbox and refresh, and the read buttons appear once posts are picked", async () => {
  allowAccess(true);
  showBookmarks(treeOf(folder("20", "RSS", [mark("21", "Feed A", "https://a.example/rss")])));
  await sourcesStorage.setValue({ folderIds: ["20"], disabled: [] });
  const item = (id: string) => ({
    id,
    title: id,
    url: `https://x.example/${id}`,
    summary: "",
    image: null,
    publishedAt: 5,
  });
  await feedCacheStorage.setValue({
    [normalizeFeedUrl("https://a.example/rss")]: { ...fresh, items: [item("one"), item("two")] },
  });
  const { findByRole, getByRole, queryByRole } = render(<FeedPage />);

  expect(await findByRole("button", { name: "Unread" })).toBeTruthy();
  expect(await findByRole("button", { name: "Refresh" })).toBeTruthy();
  expect(queryByRole("button", { name: "Mark as read" })).toBeNull();

  fireEvent.click(await findByRole("checkbox", { name: "Select post: one" }));
  expect(await findByRole("button", { name: "Mark as read" })).toBeTruthy();
  expect(getByRole("button", { name: "Mark as unread" })).toBeTruthy();
  expect(queryByRole("button", { name: "Refresh" })).toBeNull();

  fireEvent.click(getByRole("checkbox", { name: "Select all posts" }));
  expect(getByRole("checkbox", { name: "Select post: two" }).getAttribute("aria-checked")).toBe("true");
  fireEvent.click(getByRole("checkbox", { name: "Select all posts" }));
  await waitFor(() => expect(queryByRole("button", { name: "Mark as read" })).toBeNull());
  expect(getByRole("button", { name: "Refresh" })).toBeTruthy();
});

test("picked posts are marked read, then unread again, from the line above the posts", async () => {
  allowAccess(true);
  showBookmarks(treeOf(folder("20", "RSS", [mark("21", "Feed A", "https://a.example/rss")])));
  await sourcesStorage.setValue({ folderIds: ["20"], disabled: [] });
  const item = (id: string) => ({
    id,
    title: id,
    url: `https://x.example/${id}`,
    summary: "",
    image: null,
    publishedAt: 5,
  });
  await feedCacheStorage.setValue({
    [normalizeFeedUrl("https://a.example/rss")]: { ...fresh, items: [item("one"), item("two")] },
  });
  const { findByRole, getByRole, findByText } = render(<FeedPage />);

  fireEvent.click(await findByRole("checkbox", { name: "Select post: one" }));
  fireEvent.click(getByRole("button", { name: "Mark as read" }));
  await waitFor(async () => expect((await findByText("one")).closest("article")?.hasAttribute("data-read")).toBe(true));
  expect((await findByText("two")).closest("article")?.hasAttribute("data-read")).toBe(false);

  fireEvent.click(await findByRole("checkbox", { name: "Select post: one" }));
  fireEvent.click(getByRole("button", { name: "Mark as unread" }));
  await waitFor(async () =>
    expect((await findByText("one")).closest("article")?.hasAttribute("data-read")).toBe(false),
  );
});

test("the browser's root folders head a section instead of being a checkbox", async () => {
  allowAccess(true);
  showBookmarks(treeOf(folder("20", "Reading", [mark("21", "Feed A", "https://a.example/rss")])));
  const { findByRole, queryByRole } = render(<FeedPage />);

  fireEvent.click(await findByRole("button", { name: "Choose folders" }));
  expect(await findByRole("heading", { name: "Bookmarks bar", level: 4 })).toBeTruthy();
  expect(queryByRole("checkbox", { name: "Bookmarks bar" })).toBeNull();
  expect(await findByRole("checkbox", { name: "Reading" })).toBeTruthy();
});

test("a folder's checklist selects everything to switch off, switch on, or delete in one go", async () => {
  allowAccess(true);
  showBookmarks(
    treeOf(
      folder("20", "RSS", [
        mark("21", "Feed A", "https://a.example/rss"),
        mark("22", "Feed B", "https://b.example/rss"),
        mark("23", "Feed C", "https://c.example/rss"),
      ]),
    ),
  );
  await sourcesStorage.setValue({ folderIds: ["20"], disabled: [] });
  const remove = vi.spyOn(browser.bookmarks, "remove").mockResolvedValue(undefined as never);
  const { findByRole, getByRole, findByText, queryByText } = render(<FeedPage />);

  fireEvent.click(await findByRole("button", { name: "Add folder" }));
  fireEvent.click(await findByRole("checkbox", { name: "Select all: RSS" }));
  expect(await findByText("3 selected")).toBeTruthy();

  fireEvent.click(getByRole("button", { name: "Deactivate" }));
  await waitFor(async () => expect((await sourcesStorage.getValue()).disabled).toHaveLength(3));
  fireEvent.click(getByRole("button", { name: "Activate" }));
  await waitFor(async () => expect((await sourcesStorage.getValue()).disabled).toEqual([]));

  fireEvent.click(getByRole("checkbox", { name: "Select: Feed B" }));
  expect(await findByText("2 selected")).toBeTruthy();
  fireEvent.click(getByRole("button", { name: "Delete" }));
  expect(await findByText("Delete 2 bookmarks?")).toBeTruthy();
  expect(remove).not.toHaveBeenCalled();
  fireEvent.click(getByRole("button", { name: "Cancel" }));
  expect(queryByText("Delete 2 bookmarks?")).toBeNull();

  fireEvent.click(getByRole("button", { name: "Delete" }));
  fireEvent.click(getByRole("button", { name: "Delete" }));
  await waitFor(() => expect(remove.mock.calls.map(([id]) => id).toSorted()).toEqual(["21", "23"]));
});

test("a GIF is a still picture until the post is hovered, when autoplay is off", async () => {
  allowAccess(true);
  vi.spyOn(HTMLCanvasElement.prototype, "getContext").mockReturnValue(null);
  showBookmarks(treeOf(folder("20", "RSS", [mark("21", "Feed A", "https://a.example/rss")])));
  await sourcesStorage.setValue({ folderIds: ["20"], disabled: [] });
  await preferenceStorage.setValue({ ...preferenceDefaults, rssGifAutoplay: false });
  await feedCacheStorage.setValue({
    [normalizeFeedUrl("https://a.example/rss")]: {
      ...fresh,
      items: [
        {
          id: "1",
          title: "Moving",
          url: "https://x.example/1",
          summary: "",
          image: "https://x.example/a.gif",
          publishedAt: Date.now(),
        },
        {
          id: "2",
          title: "Still",
          url: "https://x.example/2",
          summary: "",
          image: "https://x.example/b.png",
          publishedAt: Date.now() - 1000,
        },
      ],
    },
  });
  const { findAllByRole } = render(<FeedPage />);

  const [moving, still] = await findAllByRole("article");
  expect(moving.querySelector("canvas")).not.toBeNull();
  expect(moving.querySelector("img")).toBeNull();
  // A picture that cannot move is not touched.
  expect(still.querySelector("img")).not.toBeNull();
  expect(still.querySelector("canvas")).toBeNull();

  fireEvent.mouseEnter(moving);
  expect(moving.querySelector("img")).not.toBeNull();
  expect(moving.querySelector("canvas")).toBeNull();
  fireEvent.mouseLeave(moving);
  expect(moving.querySelector("canvas")).not.toBeNull();
  await preferenceStorage.setValue(preferenceDefaults);
});

test("the folders dialog adds a folder under a section, and moves the checked RSS into a new folder", async () => {
  allowAccess(true);
  showBookmarks(
    treeOf(
      folder("20", "RSS", [
        mark("21", "Feed A", "https://a.example/rss"),
        mark("22", "Feed B", "https://b.example/rss"),
      ]),
    ),
  );
  await sourcesStorage.setValue({ folderIds: ["20"], disabled: [] });
  const create = vi.spyOn(browser.bookmarks, "create").mockResolvedValue({ id: "99", title: "" } as never);
  const move = vi.spyOn(browser.bookmarks, "move").mockResolvedValue({ id: "21", title: "" } as never);
  const { findByRole, getByRole, findByLabelText, queryByRole } = render(<FeedPage />);

  fireEvent.click(await findByRole("button", { name: "Add folder" }));
  const tree = within(await findByRole("navigation", { name: "Folders" }));
  fireEvent.click(tree.getByRole("button", { name: "Add folder" }));
  fireEvent.change(await findByLabelText("Folder name"), { target: { value: "Inbox" } });
  fireEvent.click(getByRole("button", { name: "Save" }));
  await waitFor(() => expect(create).toHaveBeenCalledWith({ parentId: "1", title: "Inbox" }));
  await waitFor(() => expect(queryByRole("textbox", { name: "Folder name" })).toBeNull());
  create.mockClear();

  fireEvent.click(await findByRole("checkbox", { name: "Select: Feed A" }));
  fireEvent.click(getByRole("button", { name: "Move to folder" }));
  fireEvent.click(getByRole("menuitem", { name: "Move to new folder…" }));
  fireEvent.change(await findByLabelText("Folder name"), { target: { value: "Reads" } });
  fireEvent.click(getByRole("button", { name: "Save" }));
  // The new folder is made inside the one that is open, and the checked RSS go into it.
  await waitFor(() => expect(create).toHaveBeenCalledWith({ parentId: "20", title: "Reads" }));
  await waitFor(() => expect(move).toHaveBeenCalledWith("21", { parentId: "99" }));
});

test("a folder of the folders dialog is renamed or deleted from its menu", async () => {
  allowAccess(true);
  showBookmarks(
    treeOf(
      folder("20", "RSS", [mark("21", "Feed A", "https://a.example/rss")]),
      folder("30", "News", [mark("31", "Feed B", "https://b.example/rss")]),
    ),
  );
  await sourcesStorage.setValue({ folderIds: ["20", "30"], disabled: [] });
  const update = vi.spyOn(browser.bookmarks, "update").mockResolvedValue({ id: "30", title: "" } as never);
  const removeTree = vi.spyOn(browser.bookmarks, "removeTree").mockResolvedValue(undefined as never);
  const { findByRole, getByRole, findByLabelText } = render(<FeedPage />);

  fireEvent.click(await findByRole("button", { name: "Add folder" }));
  fireEvent.click(await findByRole("button", { name: "News Folder options" }));
  fireEvent.click(await findByRole("menuitem", { name: "Edit" }));
  fireEvent.change(await findByLabelText("Folder name"), { target: { value: "Daily" } });
  fireEvent.click(getByRole("button", { name: "Save" }));
  await waitFor(() => expect(update).toHaveBeenCalledWith("30", { title: "Daily" }));

  fireEvent.click(await findByRole("button", { name: "News Folder options" }));
  fireEvent.click(await findByRole("menuitem", { name: "Delete folder" }));
  await waitFor(() => expect(removeTree).toHaveBeenCalledWith("30"));
  // A folder that is gone is no longer chosen.
  await waitFor(async () => expect((await sourcesStorage.getValue()).folderIds).toEqual(["20"]));
});

test("a folder that is not chosen yet can be managed too, but has nothing to show or hide", async () => {
  allowAccess(true);
  showBookmarks(
    treeOf(
      folder("20", "RSS", [mark("21", "Feed A", "https://a.example/rss")]),
      folder("30", "Work", [mark("31", "Docs", "https://docs.example/"), mark("32", "Wiki", "https://wiki.example/")]),
    ),
  );
  await sourcesStorage.setValue({ folderIds: ["20"], disabled: [] });
  const move = vi.spyOn(browser.bookmarks, "move").mockResolvedValue({ id: "31", title: "" } as never);
  const { findByRole, getByRole, findByText, queryByRole } = render(<FeedPage />);

  fireEvent.click(await findByRole("button", { name: "Add folder" }));
  fireEvent.click(await findByRole("button", { name: "Work" }));
  expect(await findByText("Check this folder to read the bookmarks below as RSS.")).toBeTruthy();
  expect(queryByRole("switch", { name: "Show in feed: Docs" })).toBeNull();

  fireEvent.click(getByRole("checkbox", { name: "Select: Docs" }));
  expect(await findByText("1 selected")).toBeTruthy();
  expect(queryByRole("button", { name: "Deactivate" })).toBeNull();
  fireEvent.click(getByRole("button", { name: "Move to folder" }));
  fireEvent.click(getByRole("menuitem", { name: "RSS" }));
  await waitFor(() => expect(move).toHaveBeenCalledWith("31", { parentId: "20" }));
});

test("a bookmark found not to be RSS is shown switched off, and switching it on checks it again", async () => {
  allowAccess(true);
  showBookmarks(treeOf(folder("20", "RSS", [mark("21", "Plain", "https://plain.example/")])));
  const key = normalizeFeedUrl("https://plain.example/");
  await sourcesStorage.setValue({ folderIds: ["20"], disabled: [key] });
  await feedCacheStorage.setValue({ [key]: { ...fresh, error: "parse", items: [] } });
  // The site has added RSS since it was found not to have any.
  vi.stubGlobal(
    "fetch",
    vi.fn<typeof fetch>(async () => new Response(RSS)),
  );
  const { findByRole, findByText } = render(<FeedPage />);

  fireEvent.click(await findByRole("button", { name: "Add folder" }));
  expect(await findByText("Not an RSS feed")).toBeTruthy();
  const shown = await findByRole("switch", { name: "Show in feed: Plain" });
  expect(shown.getAttribute("aria-checked")).toBe("false");

  fireEvent.click(shown);
  await waitFor(async () => expect((await sourcesStorage.getValue()).disabled).toEqual([]));
  await waitFor(async () => expect((await feedCacheStorage.getValue())[key]?.items.length).toBeGreaterThan(0));
});

test("the folders inside the open folder are listed above its RSS, and open on click", async () => {
  allowAccess(true);
  showBookmarks(
    treeOf(
      folder("40", "Dev", [
        mark("41", "Docs", "https://docs.example/"),
        folder("45", "Tools", [
          mark("46", "Wiki", "https://wiki.example/"),
          mark("47", "Blog", "https://blog.example/"),
        ]),
        folder("48", "Empty", []),
      ]),
    ),
  );
  await sourcesStorage.setValue({ folderIds: [], disabled: [] });
  await viewedFolderStorage.setValue(null);
  const { findByRole, getByRole, findByText, queryByText } = render(<FeedPage />);

  fireEvent.click(await findByRole("button", { name: "Add folder" }));
  fireEvent.click(await findByRole("button", { name: "Dev" }));
  expect(await findByText("Docs")).toBeTruthy();
  expect(getByRole("button", { name: "Open folder Tools, 2 bookmarks" })).toBeTruthy();
  expect(getByRole("button", { name: "Open folder Empty, 0 bookmarks" })).toBeTruthy();
  expect(queryByText("Wiki")).toBeNull();

  fireEvent.click(getByRole("button", { name: "Open folder Tools, 2 bookmarks" }));
  expect(await findByText("Wiki")).toBeTruthy();
  expect(queryByText("Docs")).toBeNull();

  // The path shows where the open folder is, and a folder on it goes back up.
  const path = within(getByRole("navigation", { name: "Folder path" }));
  expect(path.getByText("Tools").closest("[aria-current]")).toBeTruthy();
  fireEvent.click(path.getByRole("button", { name: "Dev" }));
  expect(await findByText("Docs")).toBeTruthy();
  expect(queryByText("Wiki")).toBeNull();
});

test("folders inside a folder stay folded until they are opened or hold what is chosen", async () => {
  allowAccess(true);
  showBookmarks(
    treeOf(
      folder("10", "Work", []),
      folder("20", "Dev", [folder("25", "Tools", [mark("26", "Feed T", "https://t.example/rss")])]),
      folder("30", "News", [folder("35", "Daily", [])]),
    ),
  );
  await sourcesStorage.setValue({ folderIds: ["35"], disabled: [] });
  const { findByRole, getByRole, queryByRole } = render(<FeedPage />);

  fireEvent.click(await findByRole("button", { name: "Add folder" }));
  // News holds the chosen Daily, so it is open. Dev holds nothing chosen, so its Tools folder is hidden.
  expect(await findByRole("checkbox", { name: "Daily" })).toBeTruthy();
  expect(queryByRole("checkbox", { name: "Tools" })).toBeNull();
  expect(getByRole("button", { name: "Subfolders: Dev" }).getAttribute("aria-expanded")).toBe("false");

  fireEvent.click(getByRole("button", { name: "Subfolders: Dev" }));
  expect(getByRole("checkbox", { name: "Tools" })).toBeTruthy();
  expect(getByRole("button", { name: "Subfolders: Dev" }).getAttribute("aria-expanded")).toBe("true");

  fireEvent.click(getByRole("button", { name: "Subfolders: News" }));
  expect(queryByRole("checkbox", { name: "Daily" })).toBeNull();

  // The arrows on a folder's name open and close it, and the toggle beside it is not a stop of its own.
  expect(getByRole("button", { name: "Subfolders: Dev" }).getAttribute("tabindex")).toBe("-1");
  const dev = getByRole("button", { name: "Dev" });
  expect(dev.getAttribute("aria-expanded")).toBe("true");
  fireEvent.keyDown(dev, { key: "ArrowLeft" });
  expect(queryByRole("checkbox", { name: "Tools" })).toBeNull();
  fireEvent.keyDown(dev, { key: "ArrowRight" });
  expect(getByRole("checkbox", { name: "Tools" })).toBeTruthy();
});

test("the sidebar lists the chosen folders with their unread counts and narrows the posts", async () => {
  allowAccess(true);
  showBookmarks(
    treeOf(
      folder("20", "News", [mark("21", "Feed A", "https://a.example/rss")]),
      folder("30", "Dev", [mark("31", "Feed B", "https://b.example/rss")]),
    ),
  );
  await sourcesStorage.setValue({ folderIds: ["20", "30"], disabled: [] });
  const item = (id: string, publishedAt: number) => ({
    id,
    title: id,
    url: `https://x.example/${id}`,
    summary: "",
    image: null,
    publishedAt,
  });
  await feedCacheStorage.setValue({
    [normalizeFeedUrl("https://a.example/rss")]: { ...fresh, items: [item("from-a", 2)] },
    [normalizeFeedUrl("https://b.example/rss")]: { ...fresh, items: [item("from-b", 1)] },
  });
  const { findByText, findByRole, queryByText } = render(<FeedPage />);

  expect(await findByText("from-a")).toBeTruthy();
  expect(queryByText("from-b")).toBeTruthy();
  expect(await findByRole("button", { name: "News (1)" })).toBeTruthy();
  expect(await findByRole("button", { name: "All (2)" })).toBeTruthy();
  fireEvent.click(await findByRole("button", { name: "News (1)" }));
  await waitFor(() => expect(queryByText("from-b")).toBeNull());
  expect(queryByText("from-a")).toBeTruthy();
});

test("posts older than a week sit under a month heading and show their day", async () => {
  allowAccess(true);
  showBookmarks(treeOf(folder("20", "RSS", [mark("21", "Feed A", "https://a.example/rss")])));
  await sourcesStorage.setValue({ folderIds: ["20"], disabled: [] });
  const old = new Date();
  old.setDate(old.getDate() - 40);
  old.setHours(9, 0, 0, 0);
  const day = new Intl.DateTimeFormat("en", { month: "short", day: "numeric" }).format(old);
  const month = new Intl.DateTimeFormat("en", {
    month: "long",
    year: old.getFullYear() === new Date().getFullYear() ? undefined : "numeric",
  }).format(old);
  await feedCacheStorage.setValue({
    [normalizeFeedUrl("https://a.example/rss")]: {
      ...fresh,
      items: [
        {
          id: "1",
          title: "Old post",
          url: "https://x.example/1",
          summary: "",
          image: null,
          publishedAt: old.getTime(),
        },
      ],
    },
  });
  const { findByRole, getByText } = render(<FeedPage />);

  expect(await findByRole("heading", { name: month, level: 2 })).toBeTruthy();
  expect(getByText(new RegExp(`^${day} `))).toBeTruthy();
});

test("the search field looks through the posts by title, summary, and source", async () => {
  allowAccess(true);
  showBookmarks(treeOf(folder("20", "RSS", [mark("21", "Feed A", "https://a.example/rss")])));
  await sourcesStorage.setValue({ folderIds: ["20"], disabled: [] });
  const item = (id: string, title: string, summary: string, publishedAt: number) => ({
    id,
    title,
    url: `https://x.example/${id}`,
    summary,
    image: null,
    publishedAt,
  });
  await feedCacheStorage.setValue({
    [normalizeFeedUrl("https://a.example/rss")]: {
      ...fresh,
      items: [
        item("1", "Deploying with Vite", "A walkthrough", 2),
        item("2", "Cooking notes", "Pasta and vite lemons", 1),
      ],
    },
  });
  const { findByRole, findAllByRole, getByRole } = render(<FeedPage />);

  const field = await findByRole("combobox", { name: "Search posts" });
  // Typing opens the list in a browser; jsdom needs the arrow key to open it after the text changes.
  field.focus();
  fireEvent.change(field, { target: { value: "vite" } });
  fireEvent.keyDown(field, { key: "ArrowDown" });
  const options = await findAllByRole("option");
  expect(options.map((option) => option.textContent)).toEqual(["Deploying with ViteFeed A", "Cooking notesFeed A"]);

  fireEvent.change(getByRole("combobox", { name: "Search posts" }), { target: { value: "zzz" } });
  await waitFor(() => expect(document.querySelector('[role="option"]')).toBeNull());
});

test("posts are grouped by day, dim once opened, and can be filtered to unread", async () => {
  allowAccess(true);
  showBookmarks(treeOf(folder("20", "RSS", [mark("21", "Feed A", "https://a.example/rss")])));
  await sourcesStorage.setValue({ folderIds: ["20"], disabled: [] });
  const noon = (daysAgo: number) => {
    const date = new Date();
    date.setHours(12, 0, 0, 0);
    return date.getTime() - daysAgo * 86_400_000;
  };
  const item = (id: string, publishedAt: number) => ({
    id,
    title: id,
    url: `https://x.example/${id}`,
    summary: "",
    image: null,
    publishedAt,
  });
  await feedCacheStorage.setValue({
    [normalizeFeedUrl("https://a.example/rss")]: { ...fresh, items: [item("fresh", noon(0)), item("older", noon(1))] },
  });
  const { findByRole, getByRole, queryByText, getAllByRole, findByText } = render(<FeedPage />);

  expect(await findByRole("heading", { name: "Today", level: 2 })).toBeTruthy();
  expect(getByRole("heading", { name: "Yesterday", level: 2 })).toBeTruthy();

  const link = (await findByText("fresh")).closest("a") as HTMLAnchorElement;
  link.addEventListener("click", (event) => event.preventDefault());
  fireEvent.click(link);
  await waitFor(() => expect(link.closest("article")?.hasAttribute("data-read")).toBe(true));
  expect(getAllByRole("article").filter((article) => article.hasAttribute("data-read"))).toHaveLength(1);

  expect(getByRole("button", { name: "All (1)" })).toBeTruthy();
  expect(getByRole("button", { name: "Unread" }).getAttribute("aria-pressed")).toBe("false");
  fireEvent.click(getByRole("button", { name: "Unread" }));
  expect(getByRole("button", { name: "Unread" }).getAttribute("aria-pressed")).toBe("true");
  await waitFor(() => expect(queryByText("fresh")).toBeNull());
  expect(queryByText("older")).toBeTruthy();

  fireEvent.click(getByRole("checkbox", { name: "Select all posts" }));
  fireEvent.click(getByRole("button", { name: "Mark as read" }));
  expect(await findByText("No unread posts.")).toBeTruthy();
});

test("a refresh says how many RSS could not be loaded", async () => {
  allowAccess(true);
  showBookmarks(
    treeOf(
      folder("20", "RSS", [
        mark("21", "Feed A", "https://a.example/rss"),
        mark("22", "Feed B", "https://b.example/rss"),
      ]),
    ),
  );
  await sourcesStorage.setValue({ folderIds: ["20"], disabled: [] });
  const old = { ...fresh, fetchedAt: 0, items: [] };
  await feedCacheStorage.setValue({
    [normalizeFeedUrl("https://a.example/rss")]: old,
    [normalizeFeedUrl("https://b.example/rss")]: old,
  });
  vi.stubGlobal(
    "fetch",
    vi.fn<typeof fetch>(async (input) => {
      if (String(input).startsWith("https://a.example")) throw new TypeError("offline");
      return new Response(RSS);
    }),
  );
  const { findByRole, findByText } = render(
    <>
      <FeedPage />
      <Toaster />
    </>,
  );

  fireEvent.click(await findByRole("button", { name: "Refresh" }));
  expect(await findByText("Could not load 1 feed", {}, { timeout: 3000 })).toBeTruthy();
  act(() => toast.close());
});

test("marking picked posts read can be undone from its notice", async () => {
  await seedOnePost();
  const { findByRole, findByText, getByRole } = render(
    <>
      <FeedPage />
      <Toaster />
    </>,
  );

  fireEvent.click(await findByRole("checkbox", { name: "Select post: Only post" }));
  fireEvent.click(getByRole("button", { name: "Mark as read" }));
  expect(await findByText("Marked 1 post as read")).toBeTruthy();
  await waitFor(async () =>
    expect((await findByText("Only post")).closest("article")?.hasAttribute("data-read")).toBe(true),
  );

  fireEvent.click(getByRole("button", { name: "Undo" }));
  await waitFor(async () =>
    expect((await findByText("Only post")).closest("article")?.hasAttribute("data-read")).toBe(false),
  );
  act(() => toast.close());
});

test("picked posts are let go when the folder or the unread filter changes", async () => {
  await seedOnePost();
  const { findByRole, getByRole, queryByRole } = render(<FeedPage />);

  fireEvent.click(await findByRole("checkbox", { name: "Select post: Only post" }));
  expect(getByRole("button", { name: "Mark as read" })).toBeTruthy();
  fireEvent.click(getByRole("button", { name: "News (1)" }));
  await waitFor(() => expect(queryByRole("button", { name: "Mark as read" })).toBeNull());
  expect(getByRole("checkbox", { name: "Select post: Only post" }).getAttribute("aria-checked")).toBe("false");

  fireEvent.click(getByRole("checkbox", { name: "Select post: Only post" }));
  expect(getByRole("button", { name: "Mark as read" })).toBeTruthy();
  fireEvent.click(getByRole("button", { name: "Unread" }));
  await waitFor(() => expect(queryByRole("button", { name: "Mark as read" })).toBeNull());
  expect(getByRole("checkbox", { name: "Select post: Only post" }).getAttribute("aria-checked")).toBe("false");
});

test("a long list has every post's link, completes a post when it comes near, and selects them all", async () => {
  // jsdom lays nothing out, so the test says which posts are near.
  let report: (post: Element, isIntersecting: boolean) => void = () => {};
  vi.stubGlobal(
    "IntersectionObserver",
    class {
      constructor(callback: (entries: { target: Element; isIntersecting: boolean }[]) => void) {
        report = (target, isIntersecting) => act(() => callback([{ target, isIntersecting }]));
      }
      observe() {}
      unobserve() {}
    },
  );
  allowAccess(true);
  const names = ["a", "b", "c"];
  showBookmarks(
    treeOf(
      folder(
        "20",
        "RSS",
        names.map((name, index) => mark(String(21 + index), name, `https://${name}.example/rss`)),
      ),
    ),
  );
  await sourcesStorage.setValue({ folderIds: ["20"], disabled: [] });
  const now = Date.now();
  await feedCacheStorage.setValue(
    Object.fromEntries(
      names.map((name, feed) => [
        `https://${name}.example/rss`,
        {
          ...fresh,
          items: Array.from({ length: 30 }, (_, index) => ({
            id: `${name}${index}`,
            title: `${name}${index}`,
            url: `https://${name}.example/${index}`,
            summary: "",
            image: `https://${name}.example/${index}.png`,
            publishedAt: now - (index * 3 + feed) * 1000,
          })),
        },
      ]),
    ),
  );
  const { getAllByRole, getByRole } = render(<FeedPage />);

  await waitFor(() => expect(getAllByRole("article")).toHaveLength(90));
  const posts = getAllByRole("article");
  expect(posts.every((post) => post.querySelector("a[data-feed-post] h3"))).toBe(true);
  const isComplete = (post: Element) =>
    post.querySelector('[role="checkbox"]') !== null && post.querySelector("button") !== null;
  expect(isComplete(posts[0]!)).toBe(true);
  const far = posts[80]!;
  expect(far.querySelector('[role="checkbox"], button, img')).toBeNull();

  report(far, false);
  expect(isComplete(far)).toBe(false);
  report(far, true);
  expect(isComplete(far)).toBe(true);
  expect(far.querySelector("img")).not.toBeNull();

  // Focus does not wait for the observer: Tab and Shift+Tab must find the controls of the posts beside this one.
  const link = posts[40]!.querySelector("a")!;
  act(() => link.focus());
  expect(posts.slice(38, 43).map(isComplete)).toEqual([false, true, true, true, false]);
  expect(document.activeElement).toBe(link);
  expect(isComplete(posts[89]!)).toBe(true);

  // Selecting and marking work on all the posts, complete or not.
  expect(posts.filter(isComplete).length).toBeLessThan(20);
  fireEvent.click(getByRole("checkbox", { name: "Select all posts" }));
  fireEvent.click(getByRole("button", { name: "Mark as read" }));
  await waitFor(() => expect(posts.every((post) => post.hasAttribute("data-read"))).toBe(true));
});
