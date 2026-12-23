import { spacingVars } from "@bolerish/tokens/semantic.stylex";
import * as stylex from "@stylexjs/stylex";

export const tileStyles = stylex.create({
  view: {
    paddingInline: 0,
    paddingBlock: 0,
    display: "flex",
    flexDirection: "column",
    height: "auto",
    minHeight: "var(--bookmark-tile-height)",
    justifyContent: "center",
  },
  content: {
    display: "flex",
    flexDirection: "column",
    alignItems: "center",
    gap: spacingVars.space1,
    width: "100%",
  },
  // The icon and the name, of up to two lines, are centered on each other in the content of the tile.
  label: {
    width: "fit-content",
    maxWidth: "100%",
    height: "2lh",
    flexShrink: 0,
    display: "-webkit-box",
    WebkitBoxOrient: "vertical",
    WebkitLineClamp: 2,
    overflow: "hidden",
    textOverflow: "ellipsis",
    whiteSpace: "normal",
    overflowWrap: "anywhere",
  },
});
