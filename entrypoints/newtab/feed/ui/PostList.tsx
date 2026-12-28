import { colorVars, spacingVars, typo } from "@bolerish/tokens/semantic.stylex";
import { Button } from "@bolerish/ui/button";
import { Empty, EmptyContent, EmptyDescription, EmptyHeader, EmptyTitle } from "@bolerish/ui/empty";
import { ScrollArea, ScrollAreaContent, ScrollAreaViewport } from "@bolerish/ui/scroll-area";
import * as stylex from "@stylexjs/stylex";
import { useRef } from "react";
import { useLanguage, usePreferences } from "~shared/lib/preferences";

import { isRead, type ReadState } from "../lib/read";
import type { FeedSource, SourceSet } from "../lib/sources";
import { formatPeriodLabel, groupByPeriod } from "../lib/time";
import type { TimelineItem } from "../lib/timeline";
import { moveFeeds, showFeeds } from "../model/feedActions";
import { markItemsRead, markItemsUnread } from "../model/read";
import type { FeedView } from "../model/useFeedView";
import { bringNearOnFocus } from "../model/useNearView";
import { FeedCard } from "./FeedCard";

/** About as many posts as a tall screen shows. The others are completed when they come near the visible part. */
const FIRST_SCREEN_POSTS = 12;

const styles = stylex.create({
  scroll: { flex: 1, minHeight: 0 },
  // An empty view fills the posts pane and centers its message, like the bookmark page does for an empty list.
  fill: { minHeight: "100%", display: "flex", flexDirection: "column" },
  empty: { flex: 1, borderWidth: 0 },
  day: { display: "grid", gap: spacingVars.space1 },
  dayHeading: {
    position: "sticky",
    top: 0,
    zIndex: 1,
    margin: 0,
    paddingBlock: spacingVars.space2,
    paddingInline: spacingVars.space3,
    backgroundColor: "var(--min-page-background, inherit)",
    color: colorVars.fgSecondary,
    fontSize: typo.fontSizeSm,
    fontWeight: typo.fontWeightSemibold,
  },
  days: {
    display: "grid",
    gap: spacingVars.space4,
    width: "100%",
    paddingBlockStart: spacingVars.space4,
    paddingBlockEnd: spacingVars.space4,
    // The text of a post starts at the page's left edge; its hover surface reaches out past it.
    paddingInlineStart: `calc(${spacingVars.space4} - ${spacingVars.space3})`,
    paddingInlineEnd: spacingVars.space4,
  },
  list: { display: "grid", gap: spacingVars.space2, margin: 0, padding: 0, listStyle: "none" },
});

type PostListProps = {
  view: FeedView;
  sources: SourceSet;
  read: ReadState;
  refreshing: boolean;
  onChooseFolders: () => void;
  onUnfollow: (feed: FeedSource) => void;
};

/** The posts in view, grouped by day for the last week and by month before that, or why there are none. */
export function PostList({ view, sources, read, refreshing, onChooseFolders, onUnfollow }: PostListProps) {
  const copy = useLanguage().feed;
  const { language, rssGifAutoplay } = usePreferences();
  const now = Date.now();
  const periods = groupByPeriod(view.items, now);
  // Also the last post, which Shift+Tab reaches from below the list.
  const completeFromStart = new Set([...view.items.slice(0, FIRST_SCREEN_POSTS), ...view.items.slice(-1)]);
  const scrollArea = useRef<HTMLDivElement>(null);

  function toggleRead(item: TimelineItem) {
    const entry = [{ feedId: item.feed.key, itemId: item.id }];
    void (isRead(read, item.feed.key, item.id) ? markItemsUnread(entry) : markItemsRead(entry));
  }

  return (
    <ScrollArea xstyle={styles.scroll}>
      <ScrollAreaViewport ref={scrollArea}>
        <ScrollAreaContent xstyle={styles.fill}>
          {sources.groups.length === 0 ? (
            <Empty xstyle={styles.empty}>
              <EmptyHeader>
                <EmptyTitle>{copy.emptyNoFolderTitle}</EmptyTitle>
                <EmptyDescription>{copy.emptyNoFolderDescription}</EmptyDescription>
              </EmptyHeader>
              <EmptyContent>
                <Button onClick={onChooseFolders}>{copy.chooseFolders}</Button>
              </EmptyContent>
            </Empty>
          ) : sources.feeds.length === 0 ? (
            <Empty xstyle={styles.empty}>
              <EmptyHeader>
                <EmptyTitle>{copy.emptyNoFeedsTitle}</EmptyTitle>
                <EmptyDescription>{copy.emptyNoFeedsDescription}</EmptyDescription>
              </EmptyHeader>
              <EmptyContent>
                <Button onClick={onChooseFolders}>{copy.addFeed}</Button>
              </EmptyContent>
            </Empty>
          ) : view.items.length > 0 ? (
            <div onFocus={bringNearOnFocus} {...stylex.props(styles.days)}>
              {periods.map((period) => (
                <section key={period.key} {...stylex.props(styles.day)}>
                  <h2 {...stylex.props(styles.dayHeading)}>
                    {formatPeriodLabel(period, now, language, copy.lastWeek)}
                  </h2>
                  <ol {...stylex.props(styles.list)}>
                    {period.items.map((item) => (
                      <li key={`${item.feed.key}:${item.id}`}>
                        <FeedCard
                          groups={sources.groups}
                          item={item}
                          language={language}
                          gifAutoplay={rssGifAutoplay}
                          selectLabel={copy.selectPost}
                          scrollArea={scrollArea}
                          complete={completeFromStart.has(item)}
                          read={isRead(read, item.feed.key, item.id)}
                          selected={view.isPicked(item)}
                          showDate={period.kind !== "day"}
                          onSelectedChange={(isPicked) => view.pick(item, isPicked)}
                          onHide={() => showFeeds([item.feed.key], false)}
                          onMove={(groupId) => void moveFeeds([item.feed], groupId)}
                          onRead={() => void markItemsRead([{ feedId: item.feed.key, itemId: item.id }])}
                          onToggleRead={() => toggleRead(item)}
                          onUnfollow={() => onUnfollow(item.feed)}
                        />
                      </li>
                    ))}
                  </ol>
                </section>
              ))}
            </div>
          ) : (
            <Empty xstyle={styles.empty}>
              <EmptyHeader>
                <EmptyTitle>{refreshing ? copy.refreshing : view.allRead ? copy.allRead : copy.noItems}</EmptyTitle>
              </EmptyHeader>
            </Empty>
          )}
        </ScrollAreaContent>
      </ScrollAreaViewport>
    </ScrollArea>
  );
}
