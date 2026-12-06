import type { BookmarkTreeNode } from "../model/types";
import { resolveBookmarkNode } from "./tree";

export type BookmarkCommand =
  | { type: "create"; id: string; input: { parentId?: string; index?: number; title: string; url?: string } }
  | { type: "update"; id: string; input: { title: string; url?: string } }
  | { type: "move"; id: string; input: { parentId: string; index?: number } }
  | { type: "remove"; id: string; folder: boolean };

/**
 * Serializes the bookmark content and order of a tree, so two reads can be compared.
 *
 * @param tree - The bookmark tree.
 * @returns A string that changes only when ids, parents, titles, urls, or order change.
 */
export function fingerprint(tree: readonly BookmarkTreeNode[]): string {
  // Compare bookmark content/order only; browser timestamps and metadata are irrelevant.
  return JSON.stringify(tree, ["id", "parentId", "title", "url", "children"]);
}

/**
 * Replaces the line breaks and tabs that the browser would turn into spaces in a command's title.
 *
 * @param command - The command to normalize. It is not mutated.
 * @returns The command with a single-line title.
 */
export function sanitizeTitle(command: BookmarkCommand): BookmarkCommand {
  if ((command.type === "create" || command.type === "update") && command.input.title !== undefined) {
    return {
      ...command,
      input: { ...command.input, title: command.input.title.replace(/[\n\r\t\u2028\u2029]/g, " ") },
    };
  }
  return command;
}

/**
 * Applies a command to a copy of the tree, the way the browser would apply it.
 *
 * @param tree - The tree to start from. It is not mutated.
 * @param command - The command to apply.
 * @returns The new tree.
 * @throws {Error} When the command's bookmark, folder, or destination does not exist in the tree.
 */
export function applyCommand(tree: readonly BookmarkTreeNode[], command: BookmarkCommand): BookmarkTreeNode[] {
  const draft = tree.map((node) => structuredClone(node));
  if (command.type === "create") {
    const parent = resolveBookmarkNode(draft, command.input.parentId ?? "1");
    if (!parent) throw new Error("Bookmark folder no longer exists.");
    parent.children ??= [];
    parent.children.splice(command.input.index ?? parent.children.length, 0, {
      ...command.input,
      id: command.id,
      parentId: parent.id,
      ...(command.input.url ? {} : { children: [] }),
    });
    reindex(parent);
    return draft;
  }
  const node = resolveBookmarkNode(draft, command.id);
  if (!node) throw new Error("Bookmark no longer exists.");
  if (command.type === "update") {
    Object.assign(node, command.input);
    return draft;
  }
  const parent = resolveBookmarkNode(draft, node.parentId ?? null);
  if (!parent?.children) throw new Error("Bookmark folder no longer exists.");
  const sourceIndex = parent.children.findIndex((child) => child.id === node.id);
  parent.children = parent.children.filter((child) => child.id !== node.id);
  reindex(parent);
  if (command.type === "move") {
    const destination = resolveBookmarkNode(draft, command.input.parentId);
    if (!destination || destination.url || destination.id === node.id) throw new Error("Invalid destination.");
    destination.children ??= [];
    let index = command.input.index ?? destination.children.length;
    if (destination.id === parent.id && command.input.index !== undefined && sourceIndex < index) index--;
    destination.children.splice(index, 0, node);
    reindex(destination);
  }
  return draft;
}

/**
 * Swaps the temporary ids of nodes created in a session for the ids the browser gave them.
 *
 * @param tree - The tree that still holds temporary ids.
 * @param createdIds - Each temporary id mapped to the browser's id.
 * @returns A new tree with the browser's ids.
 */
export function resolveCreatedNodes(
  tree: readonly BookmarkTreeNode[],
  createdIds: ReadonlyMap<string, string>,
): BookmarkTreeNode[] {
  return tree.map((node) => ({
    ...node,
    id: createdIds.get(node.id) ?? node.id,
    parentId: createdIds.get(node.parentId ?? "") ?? node.parentId,
    ...(node.children ? { children: resolveCreatedNodes(node.children, createdIds) } : {}),
  }));
}

function reindex(node: BookmarkTreeNode) {
  node.children?.forEach((child, index) => {
    child.index = index;
    child.parentId = node.id;
  });
}
