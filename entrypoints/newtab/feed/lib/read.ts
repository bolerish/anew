import type { FeedCache } from "../model/types";

/** Item ids the reader has opened, per feed. */
export type ReadState = Record<string, string[]>;

export function isRead(state: ReadState, feedId: string, itemId: string): boolean {
  return state[feedId]?.includes(itemId) ?? false;
}

export function markRead(state: ReadState, entries: readonly { feedId: string; itemId: string }[]): ReadState {
  const next: ReadState = { ...state };
  let changed = false;
  for (const { feedId, itemId } of entries) {
    if (isRead(next, feedId, itemId)) continue;
    next[feedId] = [...(next[feedId] ?? []), itemId];
    changed = true;
  }
  return changed ? next : state;
}

/** Mark opened posts as not opened again. */
export function unmarkRead(state: ReadState, entries: readonly { feedId: string; itemId: string }[]): ReadState {
  const next: ReadState = { ...state };
  let changed = false;
  for (const { feedId, itemId } of entries) {
    if (!isRead(next, feedId, itemId)) continue;
    next[feedId] = (next[feedId] ?? []).filter((id) => id !== itemId);
    if (next[feedId].length === 0) delete next[feedId];
    changed = true;
  }
  return changed ? next : state;
}

/** Forget items that are no longer cached, so the list never outgrows the feeds. */
export function pruneRead(state: ReadState, cache: FeedCache): ReadState {
  const next: ReadState = {};
  for (const [feedId, ids] of Object.entries(state)) {
    const cached = new Set(cache[feedId]?.items.map((item) => item.id));
    const kept = ids.filter((id) => cached.has(id));
    if (kept.length > 0) next[feedId] = kept;
  }
  return next;
}
