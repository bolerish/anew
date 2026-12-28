import type { BookmarkFolder } from "../model/types";

const REM = 16;
/** The least height of a folder's header or of a row in a list, `sizeVars.controlMd`. */
const ROW_HEIGHT = 2.25 * REM;
/** The least height of a tile in the grid, `--bookmark-tile-height`, and its width, `tileSizes.width`. */
const TILE_HEIGHT = 4.5 * REM;
const TILE_WIDTH = 6 * REM;

type FirstRowsInput = {
  /** The rows of columns from top to bottom. Each column holds its folders from top to bottom. */
  rows: readonly (readonly (readonly BookmarkFolder[])[])[];
  /** How much of the page to cover, in pixels. */
  height: number;
  /** No column is wider than this, in pixels. */
  width: number;
  isCollapsed: (folderId: string) => boolean;
  isGrid: (folderId: string) => boolean;
};

/**
 * Picks the bookmarks that cover the top of the page, so the page can show them before it builds the rest.
 *
 * Counts every row at its least height, so it picks a few too many and never too few.
 *
 * @returns How many bookmarks to show of each folder. A folder that is not in the map is below the covered height.
 * @example
 * const firstRows = pickFirstRows({ rows, height: innerHeight, width: innerWidth, isCollapsed, isGrid });
 * folder.items.slice(0, firstRows.get(folder.id));
 */
export function pickFirstRows({ rows, height, width, isCollapsed, isGrid }: FirstRowsInput): Map<string, number> {
  const picked = new Map<string, number>();
  const tilesPerLine = Math.max(1, Math.ceil(width / TILE_WIDTH));
  let top = 0;

  for (const columns of rows) {
    let bottom = top;
    for (const column of columns) {
      let y = top;
      for (const folder of column) {
        if (y >= height) break;
        y += ROW_HEIGHT;
        if (isCollapsed(folder.id)) {
          picked.set(folder.id, folder.items.length);
          continue;
        }
        y += folder.subfolders.length * ROW_HEIGHT;
        const lineHeight = isGrid(folder.id) ? TILE_HEIGHT : ROW_HEIGHT;
        const perLine = isGrid(folder.id) ? tilesPerLine : 1;
        const lines = Math.min(
          Math.ceil(folder.items.length / perLine),
          Math.max(0, Math.ceil((height - y) / lineHeight)),
        );
        picked.set(folder.id, Math.min(folder.items.length, lines * perLine));
        y += lines * lineHeight;
      }
      bottom = Math.max(bottom, y);
    }
    top = bottom;
  }

  return picked;
}
