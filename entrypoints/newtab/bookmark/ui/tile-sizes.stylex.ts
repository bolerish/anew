import * as stylex from "@stylexjs/stylex";

/**
 * Sizes of a bookmark tile of the icon grid.
 *
 * A tile has the same width whatever its name, and keeps `action` of room at each side of its content: the
 * handle to move it sits in the room before the content and its menu in the room after it.
 */
export const tileSizes = stylex.defineConsts({
  width: "6rem",
  action: "1.25rem",
});
