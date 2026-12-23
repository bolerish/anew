import { colorVars, spacingVars, sizeVars, typo } from "@bolerish/tokens/semantic.stylex";
import * as stylex from "@stylexjs/stylex";

export const editorStyles = stylex.create({
  group: {
    fontSize: typo.fontSizeSm,
    borderRadius: 0,
    marginBottom: spacingVars.space3,
    borderBottomWidth: sizeVars.stroke,
    borderBottomStyle: "solid",
    borderBottomColor: colorVars.strokeDefault,
    ":focus-within": { borderBottomColor: colorVars.strokeFocus },
  },
  inputGroup: {
    backgroundColor: "transparent",
    borderWidth: 0,
    borderBottomWidth: sizeVars.stroke,
    ":focus-within": { outlineStyle: "none" },
  },
  invalid: {
    borderBottomColor: colorVars.strokeFeedbackError,
    ":focus-within": { borderBottomColor: colorVars.strokeFeedbackError },
  },
  // The form in a popover: the popover has its own edge, so the form needs no underline.
  popoverGroup: {
    marginBottom: 0,
    borderBottomWidth: 0,
    ":focus-within": { borderBottomColor: "transparent" },
  },
  fields: {
    display: "grid",
    minWidth: 0,
    fontSize: typo.fontSizeSm,
    fontWeight: typo.fontWeightRegular,
    lineHeight: typo.lineHeightNormal,
  },
  actions: {
    display: "flex",
    alignItems: "center",
    justifyContent: "flex-end",
    alignSelf: "center",
    height: sizeVars.controlMd,
    gap: 0,
  },
});

/** For the fields of a form in a popover: no ring around a field, which would flash as it takes and loses focus. */
export const popoverInputStyle = { outline: "none", boxShadow: "none" } as const;
