import { useMemo } from "react";
import { z } from "zod";
import { useStorageValue } from "~shared/hooks/useStorageValue";
import { updateStoredValue } from "~shared/lib/write-lock";

import { storage } from "#imports";

import { markRead, pruneRead, unmarkRead, type ReadState } from "../lib/read";
import { feedCacheStorage, sanitizeFeedCache } from "./store";

const readSchema = z.record(z.string(), z.array(z.string())).catch(() => ({}));
const EMPTY: ReadState = {};

export const readStorage = storage.defineItem<ReadState>("local:newtab:feed:read:v1", { fallback: EMPTY });

function sanitizeRead(value: unknown): ReadState {
  return readSchema.parse(value);
}

let initialRead: ReadState = EMPTY;
export async function loadInitialReadState() {
  initialRead = sanitizeRead(await readStorage.getValue());
}

export function useReadState(): ReadState {
  const stored = useStorageValue(readStorage, () => initialRead);
  return useMemo(() => sanitizeRead(stored), [stored]);
}

export async function markItemsRead(entries: readonly { feedId: string; itemId: string }[]) {
  try {
    await updateStoredValue(readStorage, (current) => markRead(sanitizeRead(current), entries));
  } catch (error) {
    console.error("[feed] Could not save read items", error);
  }
}

export async function markItemsUnread(entries: readonly { feedId: string; itemId: string }[]) {
  try {
    await updateStoredValue(readStorage, (current) => unmarkRead(sanitizeRead(current), entries));
  } catch (error) {
    console.error("[feed] Could not save read items", error);
  }
}

/** Call after the cache changed. */
export async function pruneReadState() {
  try {
    const cache = sanitizeFeedCache(await feedCacheStorage.getValue());
    await updateStoredValue(readStorage, (current) => pruneRead(sanitizeRead(current), cache));
  } catch (error) {
    console.error("[feed] Could not tidy read items", error);
  }
}
