import { browser } from "wxt/browser";

import type { BookmarkCommand } from "../lib/draft-tree";

/**
 * Runs a command on the browser's bookmarks.
 *
 * @param command - The command to run. Its ids may be temporary ids from an earlier create.
 * @param createdIds - Each temporary id mapped to the browser's id. A create adds its own entry.
 */
export async function executeCommand(command: BookmarkCommand, createdIds: Map<string, string>): Promise<void> {
  const id = createdIds.get(command.id) ?? command.id;
  if (command.type === "create") {
    const input = {
      ...command.input,
      parentId: createdIds.get(command.input.parentId ?? "") ?? command.input.parentId,
    };
    const node = await browser.bookmarks.create(input);
    createdIds.set(command.id, node.id);
  } else if (command.type === "update") await browser.bookmarks.update(id, command.input);
  else if (command.type === "move")
    await browser.bookmarks.move(id, {
      ...command.input,
      parentId: createdIds.get(command.input.parentId) ?? command.input.parentId,
    });
  else if (command.folder) await browser.bookmarks.removeTree(id);
  else await browser.bookmarks.remove(id);
}
