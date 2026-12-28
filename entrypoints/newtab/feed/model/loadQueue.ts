import type { ServerState } from "../api/load";

/** How many feeds are loaded at a time, and how many requests one server gets at a time. */
const CONCURRENCY = 4;

/**
 * Load every feed, a few at a time. A feed whose server is silent gives its place to one from another server, and is
 * still waited for.
 *
 * On a slow connection every server seems silent, and more downloads would only make all of them time out. So the
 * places are given away only while servers answer quickly. Until then, one more feed at a time tries the connection.
 */
export function loadInQueue<T>(
  feeds: readonly T[],
  hostOf: (feed: T) => string,
  load: (feed: T, onServerState: (state: ServerState) => void) => Promise<void>,
): Promise<void> {
  const waiting = [...feeds];
  const open = new Map<T, ServerState | "asked">();
  let isLastAnswerQuick = false;

  function hasPlace() {
    const busy = [...open.values()].filter((state) => state !== "silent").length;
    return isLastAnswerQuick ? busy < CONCURRENCY : open.size < CONCURRENCY || busy === 0;
  }
  function takeNext(): T | undefined {
    const hosts = [...open.keys()].map(hostOf);
    const index = waiting.findIndex((feed) => hosts.filter((host) => host === hostOf(feed)).length < CONCURRENCY);
    return index === -1 ? undefined : waiting.splice(index, 1)[0];
  }

  return new Promise((resolve, reject) => {
    function startNext() {
      while (hasPlace()) {
        const feed = takeNext();
        if (feed === undefined) break;
        start(feed);
      }
      if (open.size === 0) resolve();
    }
    function start(feed: T) {
      open.set(feed, "asked");
      load(feed, (state) => {
        if (state === "answered") isLastAnswerQuick = open.get(feed) !== "silent";
        open.set(feed, state);
        startNext();
      }).then(() => {
        open.delete(feed);
        startNext();
      }, reject);
    }
    startNext();
  });
}
