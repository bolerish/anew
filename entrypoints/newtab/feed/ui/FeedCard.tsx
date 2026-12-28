import {
  colorVars,
  opacityVars,
  radiusVars,
  sizeVars,
  spacingVars,
  typo,
  motionVars,
} from "@bolerish/tokens/semantic.stylex";
import { Checkbox } from "@bolerish/ui/checkbox";
import * as stylex from "@stylexjs/stylex";
import { useState, type RefObject } from "react";
import type { Language } from "~shared/lib/preferences";

import { isGif } from "../lib/image";
import type { FeedGroup } from "../lib/sources";
import { formatClock, formatShortDate } from "../lib/time";
import type { TimelineItem } from "../lib/timeline";
import { useNearView } from "../model/useNearView";
import { FeedCardMenu } from "./FeedCardMenu";
import { HeroImage } from "./HeroImage";

const styles = stylex.create({
  // The row is the hover surface: a column for the checkbox, then the post.
  article: {
    position: "relative",
    display: "grid",
    gridTemplateColumns: "auto minmax(0, 1fr)",
    alignItems: "start",
    columnGap: spacingVars.space3,
    padding: spacingVars.space3,
    borderRadius: radiusVars.lg,
    backgroundColor: { default: "transparent", ":hover": colorVars.interactionHover },
    transitionProperty: "background-color",
    transitionDuration: motionVars.durationFast,
  },
  // As tall as the source line at the top of the post, so the checkbox is centered on it.
  checkbox: {
    display: "flex",
    alignItems: "center",
    fontSize: typo.fontSizeXs,
    lineHeight: typo.lineHeightNormal,
    height: "1lh",
    // The width of the checkbox, so the text does not move when it is added.
    minWidth: sizeVars.iconLg,
  },
  link: {
    display: "grid",
    columnGap: spacingVars.space4,
    minWidth: 0,
    color: "inherit",
    textDecoration: "none",
    outlineOffset: 2,
    // The day heading stays at the top of the list; a post moved to with the arrows stops below it.
    scrollMarginBlock: "3rem",
    ":focus-visible": { outlineStyle: "solid", outlineWidth: sizeVars.focusRing, outlineColor: colorVars.strokeFocus },
  },
  // The image is a thumbnail at the end of the row, so the text starts at the same place with or without one.
  linkWithImage: {
    gridTemplateColumns: {
      default: "minmax(0, 1fr) 14rem",
      "@container newtab-content (max-width: 700px)": "minmax(0, 1fr) 7rem",
    },
    // The text column is as tall as the thumbnail, so the time can sit level with the thumbnail's bottom edge.
    alignItems: "stretch",
  },
  body: { display: "flex", flexDirection: "column", gap: spacingVars.space2, minWidth: 0 },
  time: { marginBlockStart: "auto" },
  // The frame clips the image, so it can grow inside its rounded corners when the post is hovered.
  heroFrame: {
    width: "100%",
    alignSelf: "start",
    aspectRatio: "16 / 9",
    overflow: "hidden",
    borderRadius: radiusVars.md,
    backgroundColor: colorVars.bgSkeleton,
  },
  hero: {
    width: "100%",
    height: "100%",
    objectFit: "cover",
    display: "block",
    transform: {
      default: "scale(1)",
      ":is(article:hover *)": "scale(1.06)",
      ':is([data-motion-reduced="true"] *)': "none",
    },
    transitionProperty: "transform",
    transitionDuration: {
      default: motionVars.durationSlow,
      ':is([data-motion-reduced="true"] *)': motionVars.durationInstant,
    },
    transitionTimingFunction: motionVars.easingStandard,
  },
  meta: {
    display: "flex",
    flexWrap: "wrap",
    gap: spacingVars.space2,
    color: colorVars.fgSecondary,
    fontSize: typo.fontSizeXs,
  },
  // Opened posts fade back: lighter text tokens everywhere, a regular-weight title, and a washed-out image.
  heroRead: { opacity: opacityVars.disabled, filter: "grayscale(0.7)" },
  titleRead: { color: colorVars.fgTertiary, fontWeight: typo.fontWeightRegular },
  metaRead: { color: colorVars.fgTertiary },
  summaryRead: { color: colorVars.fgTertiary },
  source: { fontWeight: typo.fontWeightMedium },
  title: {
    margin: 0,
    color: colorVars.fgPrimary,
    fontFamily: typo.fontFamilyHeading,
    fontSize: typo.fontSizeLg,
    fontWeight: typo.fontWeightSemibold,
    lineHeight: typo.lineHeightTight,
    overflowWrap: "anywhere",
  },
  summary: {
    margin: 0,
    color: colorVars.fgSecondary,
    fontSize: typo.fontSizeSm,
    lineHeight: typo.lineHeightNormal,
    display: "-webkit-box",
    WebkitLineClamp: 2,
    WebkitBoxOrient: "vertical",
    overflow: "hidden",
    overflowWrap: "anywhere",
  },
});

type FeedCardProps = {
  groups: readonly FeedGroup[];
  item: TimelineItem;
  language: Language;
  /** Whether a GIF moves by itself. */
  gifAutoplay: boolean;
  selectLabel: string;
  scrollArea: RefObject<HTMLElement | null>;
  /** Show all of the post at once, without waiting for it to come near the visible part of the scroll area. */
  complete: boolean;
  read: boolean;
  selected: boolean;
  /** Under a week or month heading, the day is not in the heading, so it is shown with the time. */
  showDate: boolean;
  onSelectedChange: (selected: boolean) => void;
  onHide: () => void;
  onMove: (groupId: string) => void;
  onRead: () => void;
  onToggleRead: () => void;
  onUnfollow: () => void;
};

/**
 * One post: hero image when the feed provides one, then source, title, and summary. Opened posts are dimmed.
 * A long list shows only the text and link of a post far down, which is what searching the page, the arrow keys,
 * and screen readers need. Its picture, checkbox, and menu cost far more, and are added when it comes near.
 */
export function FeedCard({
  groups,
  item,
  language,
  gifAutoplay,
  selectLabel,
  scrollArea,
  complete,
  read,
  selected,
  showDate,
  onSelectedChange,
  onHide,
  onMove,
  onRead,
  onToggleRead,
  onUnfollow,
}: FeedCardProps) {
  const { ref, near } = useNearView(scrollArea, complete);
  // A GIF that does not play by itself moves while the post is hovered or has focus.
  const [attended, setAttended] = useState(false);
  const [imageFailed, setImageFailed] = useState(false);
  const image = imageFailed ? null : item.image;
  const clock = formatClock(item.publishedAt, language);
  const still = image !== null && isGif(image) && !gifAutoplay && !attended;
  return (
    <article
      ref={ref}
      data-read={read || undefined}
      onMouseEnter={() => setAttended(true)}
      onMouseLeave={() => setAttended(false)}
      onFocus={() => setAttended(true)}
      onBlur={() => setAttended(false)}
      {...stylex.props(styles.article)}
    >
      <div {...stylex.props(styles.checkbox)}>
        {near ? (
          <Checkbox
            aria-label={`${selectLabel}: ${item.title}`}
            checked={selected}
            onCheckedChange={(checked) => onSelectedChange(checked === true)}
          />
        ) : null}
      </div>
      <a
        href={item.url}
        data-feed-post=""
        onClick={onRead}
        onAuxClick={onRead}
        {...stylex.props(styles.link, image !== null && styles.linkWithImage)}
      >
        <div {...stylex.props(styles.body)}>
          <div {...stylex.props(styles.meta, read && styles.metaRead)}>
            <span {...stylex.props(styles.source)}>{item.feed.title}</span>
          </div>
          <h3 {...stylex.props(styles.title, read && styles.titleRead)}>{item.title}</h3>
          {item.summary ? <p {...stylex.props(styles.summary, read && styles.summaryRead)}>{item.summary}</p> : null}
          <time
            dateTime={new Date(item.publishedAt).toISOString()}
            {...stylex.props(styles.meta, styles.time, read && styles.metaRead)}
          >
            {showDate ? `${formatShortDate(item.publishedAt, language)} ${clock}` : clock}
          </time>
        </div>
        {image ? (
          <div {...stylex.props(styles.heroFrame)}>
            {near ? (
              <HeroImage
                src={image}
                still={still}
                onError={() => setImageFailed(true)}
                {...stylex.props(styles.hero, read && styles.heroRead)}
              />
            ) : null}
          </div>
        ) : null}
      </a>
      {near ? (
        <FeedCardMenu
          groups={groups}
          item={item}
          read={read}
          onHide={onHide}
          onMove={onMove}
          onToggleRead={onToggleRead}
          onUnfollow={onUnfollow}
        />
      ) : null}
    </article>
  );
}
