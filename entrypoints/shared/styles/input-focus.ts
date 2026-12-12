import { colorVars, sizeVars } from "@bolerish/tokens/semantic.stylex";
import * as stylex from "@stylexjs/stylex";

export const inputFocusStyles = stylex.create({
  underline: {
    outlineStyle: { default: "none", ":focus-within": "none", ":has(input:focus-visible)": "none" },
    borderBottomColor: {
      default: colorVars.strokeDefault,
      ":has(input:focus-visible)": {
        default: colorVars.strokeFocus,
        "@media (forced-colors: active)": "Highlight",
      },
      ":has(input:is([aria-invalid='true'], :user-invalid))": colorVars.strokeFeedbackError,
      ":has(input:is([aria-invalid='true'], :user-invalid)):has(input:focus-visible)": {
        default: colorVars.strokeFeedbackError,
        "@media (forced-colors: active)": "Highlight",
      },
    },
    borderBottomWidth: {
      default: sizeVars.stroke,
      ":has(input:focus-visible)": { "@media (forced-colors: active)": sizeVars.focusRing },
    },
    boxShadow: {
      default: "none",
      ":has(input:focus-visible)": {
        default: `inset 0 calc(${sizeVars.stroke} - ${sizeVars.focusRing}) 0 ${colorVars.strokeFocus}`,
        "@media (forced-colors: active)": "none",
      },
      ":has(input:is([aria-invalid='true'], :user-invalid)):has(input:focus-visible)": {
        default: `inset 0 calc(${sizeVars.stroke} - ${sizeVars.focusRing}) 0 ${colorVars.strokeFeedbackError}`,
        "@media (forced-colors: active)": "none",
      },
    },
  },
});

/**
 * The border colors of the search field, for a boxed control such as a select trigger: its faint color at rest, and its
 * focus color on focus or while the list is open. Only the colors; the design system's border, its focus ring and its
 * surface stay. Per-side longhands, which the design system's own border shorthands cannot outrank.
 */
const borderColor = {
  default: colorVars.strokeDefault,
  ":focus-visible": { default: colorVars.strokeFocus, "@media (forced-colors: active)": "Highlight" },
  ":is([data-popup-open])": { default: colorVars.strokeFocus, "@media (forced-colors: active)": "Highlight" },
} as const;
export const searchBorderStyles = stylex.create({
  box: {
    borderTopColor: borderColor,
    borderRightColor: borderColor,
    borderBottomColor: borderColor,
    borderLeftColor: borderColor,
  },
});
