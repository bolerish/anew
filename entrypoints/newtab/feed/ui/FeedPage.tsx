import { colorVars, sizeVars, spacingVars, typo } from "@bolerish/tokens/semantic.stylex";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@bolerish/ui/alert-dialog";
import { Button } from "@bolerish/ui/button";
import { Checkbox } from "@bolerish/ui/checkbox";
import { Empty, EmptyContent, EmptyDescription, EmptyHeader, EmptyTitle } from "@bolerish/ui/empty";
import { ScrollArea, ScrollAreaContent, ScrollAreaViewport } from "@bolerish/ui/scroll-area";
import { toast } from "@bolerish/ui/toast";
import { Toggle } from "@bolerish/ui/toggle";
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from "@bolerish/ui/tooltip";
import { ArrowClockwiseIcon, CheckIcon, CircleIcon } from "@phosphor-icons/react";
import * as stylex from "@stylexjs/stylex";
import { useState } from "react";
import { moveItem } from "~newtab/bookmark/api/move";
import { deleteItem } from "~newtab/bookmark/api/update";
import { notifyError } from "~shared/lib/notify-error";
import { useLanguage, usePreferences } from "~shared/lib/preferences";

import { isRead } from "../lib/read";
import type { FeedSource } from "../lib/sources";
import { formatPeriodLabel, groupByPeriod } from "../lib/time";
import { selectTimeline, type TimelineItem } from "../lib/timeline";
import { markItemsRead, markItemsUnread, useReadState } from "../model/read";
import { changeSources, feedCacheStorage, sanitizeFeedCache, setFeedDisabled } from "../model/store";
import { useFeeds } from "../model/useFeeds";
import { AccessBanner } from "./AccessBanner";
import { FeedCard } from "./FeedCard";
import { FeedSearch } from "./FeedSearch";
import { ALL_VIEW, FeedSidebar } from "./FeedSidebar";
import { SourcesDialog } from "./SourcesDialog";

const styles = stylex.create({
  root: { minHeight: 0, flexGrow: 1, display: "flex", flexDirection: "column" },
  // Same row as the bookmark page's search row, so switching pages does not move anything.
  searchRow: { display: "flex", alignItems: "center", flexWrap: "wrap", gap: spacingVars.space2 },
  search: { flex: 1, minWidth: { default: "12rem", "@container newtab-content (max-width: 700px)": "6rem" } },
  // Sidebar beside the posts; on a narrow page it sits above them as one row.
  body: {
    display: "grid",
    gridTemplateColumns: {
      default: "12rem minmax(0, 1fr)",
      "@container newtab-content (max-width: 700px)": "minmax(0, 1fr)",
    },
    gridTemplateRows: {
      default: "minmax(0, 1fr)",
      "@container newtab-content (max-width: 700px)": "auto minmax(0, 1fr)",
    },
    flex: 1,
    minHeight: 0,
  },
  // The posts and the line above them, to the right of the sidebar.
  pane: { display: "flex", flexDirection: "column", minWidth: 0, minHeight: 0 },
  paneHeader: {
    display: "flex",
    alignItems: "center",
    justifyContent: "space-between",
    gap: spacingVars.space1,
    // As tall as the sidebar's first row (padding included), so the two line up whatever the controls' size.
    minHeight: `calc(${sizeVars.controlMd} + ${spacingVars.space2})`,
    paddingBlockStart: spacingVars.space2,
    // The select-all checkbox is straight above the checkboxes of the posts, and the day headings start there too.
    paddingInlineStart: spacingVars.space4,
  },
  paneTools: { display: "flex", alignItems: "center", gap: spacingVars.space2 },
  toolLabel: { display: { default: "inline", "@container newtab-content (max-width: 700px)": "none" } },
  toolDivider: {
    flexShrink: 0,
    width: sizeVars.stroke,
    height: sizeVars.iconMd,
    margin: 0,
    borderWidth: 0,
    backgroundColor: colorVars.strokeDefault,
  },
  toolIcon: { width: sizeVars.iconMd, height: sizeVars.iconMd },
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

/** The RSS page: newest posts from the chosen bookmark folders, grouped by day for the last week and by month before that. */
export function FeedPage() {
  const copy = useLanguage().feed;
  const { language } = usePreferences();
  const { bookmarkTree, settings, sources, cache, refreshing, refresh, access } = useFeeds();
  const read = useReadState();
  const [view, setView] = useState(ALL_VIEW);
  const [unreadOnly, setUnreadOnly] = useState(false);
  const [picked, setPicked] = useState<ReadonlySet<string>>(new Set());
  const [sourcesOpen, setSourcesOpen] = useState(false);
  const [unfollowing, setUnfollowing] = useState<FeedSource | null>(null);
  const hasFolders = sources.groups.length > 0;
  const hasFeeds = sources.feeds.length > 0;
  const isUnread = (item: { id: string; feed: { key: string } }) => !isRead(read, item.feed.key, item.id);
  const allPosts = selectTimeline(sources.feeds, cache, null);
  const activeGroup = sources.groups.some((group) => group.id === view) ? view : null;
  const inView = activeGroup ? selectTimeline(sources.feeds, cache, activeGroup) : allPosts;
  const unreadInView = inView.filter(isUnread);
  const items = unreadOnly ? unreadInView : inView;
  const noUnread = !unreadOnly && unreadInView.length === 0;
  const unread = {
    all: allPosts.filter(isUnread).length,
    byGroup: new Map(
      sources.groups.map((group) => [group.id, selectTimeline(sources.feeds, cache, group.id).filter(isUnread).length]),
    ),
  };
  // Posts are picked with the checkboxes. A pick of a post that is no longer listed does not count.
  const postKey = (item: TimelineItem) => `${item.feed.key}\u0000${item.id}`;
  const chosen = items.filter((item) => picked.has(postKey(item)));
  const allChosen = items.length > 0 && chosen.length === items.length;
  const entriesOf = (list: readonly TimelineItem[]) => list.map((item) => ({ feedId: item.feed.key, itemId: item.id }));

  function changeView(next: string) {
    setView(next);
    setPicked(new Set());
  }
  function changeUnreadOnly(next: boolean) {
    setUnreadOnly(next);
    setPicked(new Set());
  }
  function pick(item: TimelineItem, isPicked: boolean) {
    setPicked((current) => {
      const next = new Set(current);
      if (isPicked) next.add(postKey(item));
      else next.delete(postKey(item));
      return next;
    });
  }

  function markChosenRead() {
    const fresh = entriesOf(chosen.filter(isUnread));
    setPicked(new Set());
    if (fresh.length === 0) return;
    void markItemsRead(fresh);
    toast.add({
      id: "feed-mark-read",
      title: copy.markedRead(fresh.length),
      actionProps: { children: copy.undo, onClick: () => void markItemsUnread(fresh) },
    });
  }
  function markChosenUnread() {
    void markItemsUnread(entriesOf(chosen));
    setPicked(new Set());
  }

  const bookmarkOf = (feed: FeedSource) => ({
    id: feed.bookmarkId,
    parentId: feed.groupId,
    title: feed.title,
    url: feed.url,
  });

  function toggleRead(item: TimelineItem) {
    const entry = [{ feedId: item.feed.key, itemId: item.id }];
    void (isRead(read, item.feed.key, item.id) ? markItemsUnread(entry) : markItemsRead(entry));
  }

  async function refreshAll() {
    await refresh(true);
    // A site that could not be reached is worth saying so; waiting for access is already shown by the banner.
    const saved = sanitizeFeedCache(await feedCacheStorage.getValue());
    const failed = sources.feeds.filter((feed) => !feed.disabled && saved[feed.key]?.error === "network").length;
    if (failed > 0) toast.add({ id: "feed-refresh", type: "error", title: copy.refreshFailed(failed) });
  }
  const now = Date.now();
  const periods = groupByPeriod(items, now);

  return (
    <section aria-label={copy.feeds} {...stylex.props(styles.root)}>
      <div {...stylex.props(styles.searchRow)}>
        <div {...stylex.props(styles.search)}>
          <FeedSearch
            items={allPosts}
            onOpen={(item) => {
              void markItemsRead([{ feedId: item.feed.key, itemId: item.id }]);
              window.location.assign(item.url);
            }}
          />
        </div>
      </div>
      {access.missing.length > 0 ? (
        <AccessBanner count={access.missing.length} onAllow={() => void access.grant().then(() => refresh(false))} />
      ) : null}
      <div {...stylex.props(styles.body)}>
        <FeedSidebar
          groups={sources.groups}
          unread={unread}
          value={activeGroup ?? ALL_VIEW}
          onAddFolder={() => setSourcesOpen(true)}
          onChange={changeView}
        />
        <div {...stylex.props(styles.pane)}>
          {hasFeeds ? (
            <div {...stylex.props(styles.paneHeader)}>
              <div {...stylex.props(styles.paneTools)}>
                <Checkbox
                  aria-label={copy.selectAllPosts}
                  checked={allChosen}
                  indeterminate={chosen.length > 0 && !allChosen}
                  disabled={items.length === 0}
                  onCheckedChange={(checked) => setPicked(checked === true ? new Set(items.map(postKey)) : new Set())}
                />
                {/* With nothing unread there is nothing to filter to. It stays on while pressed, so it can be switched off. */}
                <Toggle
                  size="sm"
                  pressed={unreadOnly}
                  disabled={noUnread}
                  onPressedChange={changeUnreadOnly}
                  // A disabled toggle keeps no fill, so it reads as plain, unavailable text.
                  style={noUnread ? { backgroundColor: "transparent" } : undefined}
                >
                  {copy.unread}
                </Toggle>
                <hr aria-hidden="true" {...stylex.props(styles.toolDivider)} />
                {chosen.length === 0 ? (
                  <TooltipProvider>
                    <Tooltip>
                      <TooltipTrigger
                        render={
                          <Button
                            size="icon"
                            variant="ghost"
                            style={{ width: sizeVars.controlSm, height: sizeVars.controlSm }}
                            aria-label={refreshing ? copy.refreshing : copy.refresh}
                            disabled={refreshing}
                            onClick={() => void refreshAll()}
                          >
                            <ArrowClockwiseIcon aria-hidden="true" {...stylex.props(styles.toolIcon)} />
                          </Button>
                        }
                      />
                      <TooltipContent>{refreshing ? copy.refreshing : copy.refresh}</TooltipContent>
                    </Tooltip>
                  </TooltipProvider>
                ) : (
                  <>
                    <Button size="sm" variant="ghost" onClick={markChosenRead}>
                      <CheckIcon aria-hidden="true" {...stylex.props(styles.toolIcon)} />
                      <span {...stylex.props(styles.toolLabel)}>{copy.markRead}</span>
                    </Button>
                    <Button size="sm" variant="ghost" onClick={markChosenUnread}>
                      <CircleIcon aria-hidden="true" {...stylex.props(styles.toolIcon)} />
                      <span {...stylex.props(styles.toolLabel)}>{copy.markUnread}</span>
                    </Button>
                  </>
                )}
              </div>
            </div>
          ) : null}
          <ScrollArea xstyle={styles.scroll}>
            <ScrollAreaViewport>
              <ScrollAreaContent xstyle={styles.fill}>
                {!hasFolders ? (
                  <Empty xstyle={styles.empty}>
                    <EmptyHeader>
                      <EmptyTitle>{copy.emptyNoFolderTitle}</EmptyTitle>
                      <EmptyDescription>{copy.emptyNoFolderDescription}</EmptyDescription>
                    </EmptyHeader>
                    <EmptyContent>
                      <Button onClick={() => setSourcesOpen(true)}>{copy.chooseFolders}</Button>
                    </EmptyContent>
                  </Empty>
                ) : !hasFeeds ? (
                  <Empty xstyle={styles.empty}>
                    <EmptyHeader>
                      <EmptyTitle>{copy.emptyNoFeedsTitle}</EmptyTitle>
                      <EmptyDescription>{copy.emptyNoFeedsDescription}</EmptyDescription>
                    </EmptyHeader>
                    <EmptyContent>
                      <Button onClick={() => setSourcesOpen(true)}>{copy.addFeed}</Button>
                    </EmptyContent>
                  </Empty>
                ) : items.length > 0 ? (
                  <div {...stylex.props(styles.days)}>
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
                                read={isRead(read, item.feed.key, item.id)}
                                selected={picked.has(postKey(item))}
                                showDate={period.kind !== "day"}
                                onSelectedChange={(isPicked) => pick(item, isPicked)}
                                onHide={() =>
                                  void changeSources((current) => setFeedDisabled(current, item.feed.key, true))
                                }
                                onMove={(groupId) =>
                                  void moveItem(bookmarkOf(item.feed), { parentId: groupId }).catch(notifyError)
                                }
                                onRead={() => void markItemsRead([{ feedId: item.feed.key, itemId: item.id }])}
                                onToggleRead={() => toggleRead(item)}
                                onUnfollow={() => setUnfollowing(item.feed)}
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
                      <EmptyTitle>
                        {refreshing ? copy.refreshing : unreadOnly && inView.length > 0 ? copy.allRead : copy.noItems}
                      </EmptyTitle>
                    </EmptyHeader>
                  </Empty>
                )}
              </ScrollAreaContent>
            </ScrollAreaViewport>
          </ScrollArea>
        </div>
      </div>
      <AlertDialog open={unfollowing !== null} onOpenChange={(open) => !open && setUnfollowing(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>{copy.unfollowTitle(unfollowing?.title ?? "")}</AlertDialogTitle>
            <AlertDialogDescription>{copy.unfollowDescription}</AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>{copy.cancel}</AlertDialogCancel>
            <AlertDialogAction
              onClick={() => {
                if (unfollowing) void deleteItem(bookmarkOf(unfollowing)).catch(notifyError);
                setUnfollowing(null);
              }}
            >
              {copy.unfollow}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
      <SourcesDialog
        bookmarkTree={bookmarkTree}
        cache={cache}
        open={sourcesOpen}
        settings={settings}
        sources={sources}
        onOpenChange={setSourcesOpen}
      />
    </section>
  );
}
