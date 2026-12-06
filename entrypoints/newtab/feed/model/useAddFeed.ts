import { useState, type FormEvent } from "react";
import { createItem } from "~newtab/bookmark/api/create";

import { FeedLoadError, loadFeed } from "../api/load";
import { hasFeedAccess, requestFeedAccess } from "../api/permission";
import { toWebUrl } from "../lib/text";
import { refreshFeeds } from "./refresh";

export type AddFeedProblem = "invalidUrl" | "accessDenied" | "notAFeed" | "unreachable" | "tooLarge" | "duplicate";
export type AddFeedState =
  | { status: "idle" }
  | { status: "checking" }
  | { status: "choose"; candidates: string[] }
  | { status: "failed"; problem: AddFeedProblem };

/** Accept `example.com` as well as full addresses. */
export function normalizeInput(value: string): string | null {
  const trimmed = value.trim();
  if (!trimmed) return null;
  return toWebUrl(trimmed) ?? toWebUrl(`https://${trimmed}`);
}

/** Why loading failed, in the words of the form. */
function problemOf(error: unknown): AddFeedProblem {
  if (!(error instanceof FeedLoadError)) return "notAFeed";
  return { network: "unreachable", permission: "accessDenied", tooLarge: "tooLarge", parse: "notAFeed" }[
    error.kind
  ] as AddFeedProblem;
}

/** Adds an RSS as a bookmark in one of the chosen folders. */
export function useAddFeed() {
  const [state, setState] = useState<AddFeedState>({ status: "idle" });

  async function save(url: string, title: string, folderId: string, finish: () => void) {
    try {
      const result = await createItem({ parentId: folderId, title: title || new URL(url).hostname, url });
      if (result === "duplicate") return setState({ status: "failed", problem: "duplicate" });
    } catch (error) {
      console.error("[feed] Could not save the bookmark", error);
      return setState({ status: "idle" });
    }
    void refreshFeeds();
    finish();
  }

  async function addFromUrl(url: string, folderId: string, finish: () => void) {
    try {
      const loaded = await loadFeed(url);
      // No validators are sent here, so a "not modified" reply cannot happen; treat it as not a feed.
      if (loaded.type === "unchanged") return setState({ status: "failed", problem: "notAFeed" });
      if (loaded.type === "feed") return await save(url, loaded.feed.title, folderId, finish);
      const access = await Promise.all(loaded.urls.map((candidate) => hasFeedAccess([candidate])));
      const candidate = loaded.urls.find((_, index) => access[index]);
      if (candidate) {
        const feed = await loadFeed(candidate);
        if (feed.type === "feed") return await save(candidate, feed.feed.title, folderId, finish);
      }
      setState({ status: "choose", candidates: loaded.urls });
    } catch (error) {
      setState({ status: "failed", problem: problemOf(error) });
      if (!(error instanceof FeedLoadError)) console.error("[feed] Could not add feed", error);
    }
  }

  /** Asks for access to the address first: browsers only show the prompt directly after a click. */
  function submit(event: FormEvent<HTMLFormElement>, rawUrl: string, folderId: string, finish: () => void) {
    event.preventDefault();
    const url = normalizeInput(rawUrl);
    if (!url) return setState({ status: "failed", problem: "invalidUrl" });
    setState({ status: "checking" });
    void requestFeedAccess([url]).then((granted) =>
      granted ? addFromUrl(url, folderId, finish) : setState({ status: "failed", problem: "accessDenied" }),
    );
  }

  /** Add one of the feeds found on a page, after allowing its site. */
  function chooseCandidate(url: string, folderId: string, finish: () => void) {
    setState({ status: "checking" });
    void requestFeedAccess([url]).then((granted) =>
      granted ? addFromUrl(url, folderId, finish) : setState({ status: "failed", problem: "accessDenied" }),
    );
  }

  return { state, submit, chooseCandidate, reset: () => setState({ status: "idle" }) };
}
