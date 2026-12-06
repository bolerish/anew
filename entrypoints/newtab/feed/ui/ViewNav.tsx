import { colorVars, motionVars, sizeVars, spacingVars, typo } from "@bolerish/tokens/semantic.stylex";
import * as stylex from "@stylexjs/stylex";
import { useLanguage } from "~shared/lib/preferences";

import type { View } from "../model/view";

const styles = stylex.create({
  nav: { display: "flex", alignItems: "center", gap: spacingVars.space4, flexShrink: 0 },
  link: {
    appearance: "none",
    margin: 0,
    paddingBlock: 0,
    paddingInline: 0,
    borderWidth: 0,
    backgroundColor: "transparent",
    minHeight: sizeVars.controlSm,
    cursor: { default: "pointer", ":disabled": "default" },
    fontFamily: typo.fontFamilyHeading,
    // The same size as the date and weather on the other side of the header.
    fontSize: `calc(${typo.fontSizeSm} / var(--mds-content-scale, 1) * var(--mds-heading-scale, 1))`,
    // The same weight for both, so switching pages only changes the color and never moves the neighbor.
    fontWeight: typo.fontWeightMedium,
    lineHeight: typo.lineHeightNormal,
    color: { default: colorVars.fgTertiary, ":hover": colorVars.fgPrimary, ":disabled": colorVars.fgDisabled },
    transitionProperty: "color",
    transitionDuration: motionVars.durationFast,
    ":focus-visible": {
      outlineStyle: "solid",
      outlineWidth: sizeVars.focusRing,
      outlineColor: colorVars.strokeFocus,
      outlineOffset: sizeVars.stroke,
    },
  },
  // The page you are on is dark; the other one is muted until it is hovered.
  current: { color: colorVars.fgPrimary },
});

/** "Bookmarks  RSS" at the end of the header. The page you are on is dark, the other one is muted. */
export function ViewNav({
  value,
  disabled,
  onChange,
}: {
  value: View;
  disabled?: boolean;
  onChange: (view: View) => void;
}) {
  const { feed: copy, settings } = useLanguage();
  const pages = [
    { view: "bookmarks", label: settings.bookmarks },
    { view: "feeds", label: copy.feeds },
  ] as const;
  return (
    <nav aria-label={copy.viewLabel} {...stylex.props(styles.nav)}>
      {pages.map((page) => (
        <button
          key={page.view}
          type="button"
          aria-current={page.view === value ? "page" : undefined}
          disabled={disabled && page.view !== value}
          onClick={() => onChange(page.view)}
          {...stylex.props(styles.link, page.view === value && styles.current)}
        >
          {page.label}
        </button>
      ))}
    </nav>
  );
}
