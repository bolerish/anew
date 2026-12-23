import { sizeVars, spacingVars } from "@bolerish/tokens/semantic.stylex";
import * as stylex from "@stylexjs/stylex";

export const rowStyles = stylex.create({
  inset: { borderWidth: 0, paddingInlineStart: spacingVars.space2, paddingInlineEnd: 0 },
  columns: {
    display: "grid",
    gridTemplateColumns: `calc(${sizeVars.controlSm} - ${spacingVars.space2}) minmax(0,1fr)`,
    alignItems: "center",
    gap: spacingVars.space2,
    minWidth: 0,
  },
  iconSlot: {
    width: sizeVars.iconLg,
    height: sizeVars.iconLg,
    display: "grid",
    placeItems: "center",
    flexShrink: 0,
  },
  labelInset: { paddingInline: spacingVars.space1 },
  // A folder's row keeps the same space before its toggle as a bookmark's row keeps before its icon. The toggle is
  // narrower by that space, so the name stays where it was.
  folderInset: { paddingInlineStart: spacingVars.space2 },
  folderToggle: { width: `calc(${sizeVars.controlSm} - ${spacingVars.space2})`, flexShrink: 0, margin: 0 },
});
