import { colorVars, radiusVars, sizeVars, spacingVars, typo } from "@bolerish/tokens/semantic.stylex";
import { PlusIcon } from "@phosphor-icons/react";
import * as stylex from "@stylexjs/stylex";
import { type CSSProperties, useEffect, useRef, useState } from "react";
import { useLanguage } from "~shared/lib/preferences";

import type { FeedGroup } from "../lib/sources";
import { ALL_VIEW } from "../model/useFeedView";
import { useFolderLabel } from "./messages";

const styles = stylex.create({
  nav: {
    display: "flex",
    flexDirection: { default: "column", "@container newtab-content (max-width: 700px)": "row" },
    alignItems: { default: "stretch", "@container newtab-content (max-width: 700px)": "center" },
    gap: spacingVars.space1,
    minWidth: 0,
    minHeight: 0,
    overflow: "auto",
    // As a row, the edge that has more entries beyond it fades out. The fade is worked out from the scroll position.
    maskImage: { default: null, "@container newtab-content (max-width: 700px)": "var(--feed-fade, none)" },
    // Its first row is on the same line as the toolbar above the posts.
    paddingBlockStart: spacingVars.space2,
    // The entries start at the page's left edge, like the date above and the search line, and stay inside it.
    paddingInlineStart: spacingVars.space4,
    paddingInlineEnd: spacingVars.space2,
    paddingBlockEnd: {
      default: spacingVars.space4,
      "@container newtab-content (max-width: 700px)": spacingVars.space1,
    },
  },
  item: {
    appearance: "none",
    display: "flex",
    alignItems: "center",
    justifyContent: "space-between",
    gap: spacingVars.space3,
    flexShrink: 0,
    minHeight: sizeVars.controlMd,
    paddingBlock: 0,
    paddingInline: spacingVars.space2,
    // A column of plain rows beside the posts; chips with an outline when it turns into a row above them.
    borderWidth: { default: 0, "@container newtab-content (max-width: 700px)": sizeVars.stroke },
    borderStyle: "solid",
    borderColor: colorVars.strokeDefault,
    borderRadius: { default: radiusVars.sm, "@container newtab-content (max-width: 700px)": radiusVars.md },
    backgroundColor: { default: "transparent", ":hover": colorVars.interactionHover },
    color: colorVars.fgSecondary,
    font: "inherit",
    fontSize: typo.fontSizeSm,
    textAlign: "start",
    cursor: "pointer",
    ":focus-visible": {
      outlineStyle: "solid",
      outlineWidth: sizeVars.focusRing,
      outlineColor: colorVars.strokeFocus,
    },
  },
  // The chosen entry is a filled row beside the posts, and a solid chip above them.
  current: {
    backgroundColor: {
      default: colorVars.interactionSelected,
      "@container newtab-content (max-width: 700px)": colorVars.bgInverse,
    },
    color: {
      default: colorVars.fgPrimary,
      "@container newtab-content (max-width: 700px)": colorVars.fgInverse,
    },
    borderColor: "transparent",
  },
  add: { justifyContent: "flex-start", gap: spacingVars.space2 },
  addIcon: { width: sizeVars.iconMd, height: sizeVars.iconMd, flexShrink: 0 },
  label: { overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap", minWidth: 0 },
  count: { color: colorVars.fgSecondary, fontSize: typo.fontSizeXs, flexShrink: 0 },
  divider: {
    flexShrink: 0,
    alignSelf: "stretch",
    marginBlock: spacingVars.space2,
    marginInline: 0,
    borderWidth: 0,
    backgroundColor: colorVars.strokeDefault,
    // Chips need no divider between them.
    display: { default: "block", "@container newtab-content (max-width: 700px)": "none" },
    height: sizeVars.stroke,
    width: "auto",
  },
});

type FeedSidebarProps = {
  groups: readonly FeedGroup[];
  /** Number of posts not opened yet, overall and per folder. */
  unread: { all: number; byGroup: ReadonlyMap<string, number> };
  value: string;
  onAddFolder: () => void;
  onChange: (value: string) => void;
};

/**
 * Where to look: everything, or one of the chosen folders, with a way to add another folder at the end.
 * On a narrow page it turns into a single scrolling row.
 */
export function FeedSidebar({ groups, unread, value, onAddFolder, onChange }: FeedSidebarProps) {
  const copy = useLanguage().feed;
  const folderLabel = useFolderLabel();
  const navRef = useRef<HTMLElement | null>(null);
  const [fade, setFade] = useState({ start: false, end: false });

  // The row scrolls sideways when it is too narrow for every entry: show which edges have more beyond them.
  useEffect(() => {
    const nav = navRef.current;
    if (!nav) return;
    function update() {
      if (!nav) return;
      const start = nav.scrollLeft > 1;
      const end = nav.scrollLeft + nav.clientWidth < nav.scrollWidth - 1;
      setFade((current) => (current.start === start && current.end === end ? current : { start, end }));
    }
    update();
    nav.addEventListener("scroll", update, { passive: true });
    const observer = typeof ResizeObserver === "undefined" ? null : new ResizeObserver(update);
    observer?.observe(nav);
    return () => {
      nav.removeEventListener("scroll", update);
      observer?.disconnect();
    };
  }, [groups.length]);

  // A chosen entry that is cut off by the edge scrolls to the start of the row, so it is always in sight.
  useEffect(() => {
    const nav = navRef.current;
    const current = nav?.querySelector<HTMLElement>("[aria-current]");
    if (!nav || !current) return;
    const navBox = nav.getBoundingClientRect();
    const box = current.getBoundingClientRect();
    if (box.left >= navBox.left && box.right <= navBox.right) return;
    const gutter = Number.parseFloat(getComputedStyle(nav).paddingInlineStart) || 0;
    nav.scrollLeft += box.left - navBox.left - gutter;
  }, [value]);

  const edge = 24;
  const fadeStyle = {
    "--feed-fade": `linear-gradient(to right, ${fade.start ? "transparent" : "black"} 0, black ${fade.start ? edge : 0}px, black calc(100% - ${fade.end ? edge : 0}px), ${fade.end ? "transparent" : "black"} 100%)`,
  } as CSSProperties;

  return (
    <nav
      ref={navRef}
      data-feed-sidebar=""
      aria-label={copy.sidebarLabel}
      {...stylex.props(styles.nav)}
      style={fadeStyle}
    >
      <SidebarItem
        label={copy.all}
        count={unread.all}
        current={value === ALL_VIEW}
        onClick={() => onChange(ALL_VIEW)}
      />
      {groups.length > 0 ? <hr aria-hidden="true" {...stylex.props(styles.divider)} /> : null}
      {groups.map((group) => (
        <SidebarItem
          key={group.id}
          label={folderLabel(group.id, group.title)}
          count={unread.byGroup.get(group.id) ?? 0}
          current={value === group.id}
          onClick={() => onChange(group.id)}
        />
      ))}
      <button type="button" onClick={onAddFolder} {...stylex.props(styles.item, styles.add)}>
        <PlusIcon aria-hidden="true" {...stylex.props(styles.addIcon)} />
        <span {...stylex.props(styles.label)}>{copy.addSource}</span>
      </button>
    </nav>
  );
}

function SidebarItem({
  label,
  count,
  current,
  onClick,
}: {
  label: string;
  count: number;
  current: boolean;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      aria-current={current ? "true" : undefined}
      aria-label={count > 0 ? `${label} (${count})` : label}
      onClick={onClick}
      {...stylex.props(styles.item, current && styles.current)}
    >
      <span {...stylex.props(styles.label)}>{label}</span>
      {count > 0 ? <span {...stylex.props(styles.count)}>{count}</span> : null}
    </button>
  );
}
