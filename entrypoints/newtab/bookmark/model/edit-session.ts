import { useSyncExternalStore } from "react";
import { browser } from "wxt/browser";
import { withMinWriteLock } from "~shared/lib/write-lock";

import { remapCreatedIds } from "../../settings/bookmark/lib/remap";
import type { BookmarkSettings } from "../../settings/bookmark/model/schema";
import { executeCommand } from "../api/execute";
import { applyCommand, fingerprint, resolveCreatedNodes, sanitizeTitle, type BookmarkCommand } from "../lib/draft-tree";
import type { BookmarkTreeNode } from "./types";

type Draft = { tree: BookmarkTreeNode[]; settings: BookmarkSettings; commands: BookmarkCommand[] };
const listeners = new Set<() => void>();
let history: Draft[] = [];
let cursor = -1;
let baseline = "";
let completed = 0;
const createdIds = new Map<string, string>();
let state = {
  active: false,
  busy: false,
  /** A save stopped partway: some changes are in the browser. The user can save the rest or leave. */
  failed: false,
  /** Bookmarks also changed elsewhere since then, so the rest cannot be saved. The user can only leave. */
  outdated: false,
  canUndo: false,
  canRedo: false,
  draft: null as Draft | null,
};
export type EditSession = typeof state;
export const getEditSession = () => state;
export function subscribeEditSession(listener: () => void) {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}
export function useEditSession() {
  return useSyncExternalStore(subscribeEditSession, getEditSession);
}
function publish() {
  const canNavigateHistory = !state.busy && !state.failed;
  state = {
    ...state,
    draft: history[cursor] ?? null,
    canUndo: cursor > 0 && canNavigateHistory,
    canRedo: cursor < history.length - 1 && canNavigateHistory,
  };
  for (const listener of listeners) listener();
}
export async function beginEditing(settings: BookmarkSettings) {
  if (state.active || state.busy) return;
  state = { ...state, busy: true };
  publish();
  try {
    const tree = await browser.bookmarks.getTree();
    baseline = fingerprint(tree);
    history = [{ tree, settings: structuredClone(settings), commands: [] }];
    cursor = 0;
    completed = 0;
    createdIds.clear();
    state = { ...state, active: true };
  } finally {
    state = { ...state, busy: false };
    publish();
  }
}
function push(draft: Draft) {
  history = [...history.slice(0, cursor + 1), draft];
  cursor++;
  publish();
}
export function undoEditing() {
  if (state.canUndo) {
    cursor--;
    publish();
  }
}
export function redoEditing() {
  if (state.canRedo) {
    cursor++;
    publish();
  }
}
/** Ends the session without saving. What a save that stopped partway already wrote stays in the browser. */
export function cancelEditing() {
  if (state.busy) return;
  history = [];
  cursor = -1;
  state = { ...state, active: false, failed: false, outdated: false };
  publish();
}
export function stageBookmarkSettings(settings: BookmarkSettings): boolean {
  if (!state.active) return false;
  if (state.busy || state.failed) throw new Error("Finish saving before editing again.");
  push({ ...history[cursor], settings });
  return true;
}
export async function performBookmarkCommand(command: BookmarkCommand) {
  command = sanitizeTitle(command);
  if (!state.active) {
    await withMinWriteLock(() => executeCommand(command, createdIds));
    return;
  }
  if (state.busy || state.failed) throw new Error("Finish saving before editing again.");
  const current = history[cursor];
  push({ ...current, tree: applyCommand(current.tree, command), commands: [...current.commands, command] });
}
/** Whether the browser's bookmarks differ from what this session last read or wrote. */
async function hasOutsideChange(): Promise<boolean> {
  try {
    return fingerprint(await browser.bookmarks.getTree()) !== baseline;
  } catch {
    // Unknown. The next save compares again before it writes.
    return false;
  }
}
export async function saveEditing(saveSettings: (settings: BookmarkSettings, base: BookmarkSettings) => Promise<void>) {
  if (!state.active || state.busy) return;
  state = { ...state, busy: true };
  publish();
  try {
    await withMinWriteLock(async () => {
      if (fingerprint(await browser.bookmarks.getTree()) !== baseline)
        throw new Error("Bookmarks changed outside this editor. Cancel and reopen editing.");
      const draft = history[cursor];
      // Browser bookmark APIs have no transaction: retain progress so a retry cannot duplicate successful operations.
      while (completed < draft.commands.length) {
        // oxlint-disable-next-line no-await-in-loop -- Later commands can reference IDs created by earlier commands.
        await executeCommand(draft.commands[completed], createdIds);
        completed++;
        const savedDraft = history.find((entry) => entry.commands.length === completed)!;
        baseline = fingerprint(resolveCreatedNodes(savedDraft.tree, createdIds));
      }
      await saveSettings(remapCreatedIds(draft.settings, createdIds), history[0].settings);
    });
    history = [];
    cursor = -1;
    state = { ...state, active: false, failed: false, outdated: false };
  } catch (error) {
    const failed = completed > 0;
    state = { ...state, failed, outdated: failed && (await hasOutsideChange()) };
    throw error;
  } finally {
    state = { ...state, busy: false };
    publish();
  }
}
