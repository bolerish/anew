import { colorVars, sizeVars, spacingVars } from "@bolerish/tokens/semantic.stylex";
import { Button } from "@bolerish/ui/button";
import { Checkbox } from "@bolerish/ui/checkbox";
import { toast } from "@bolerish/ui/toast";
import { Toggle } from "@bolerish/ui/toggle";
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from "@bolerish/ui/tooltip";
import { ArrowClockwiseIcon, CheckIcon, CircleIcon } from "@phosphor-icons/react";
import * as stylex from "@stylexjs/stylex";
import { useLanguage } from "~shared/lib/preferences";

import type { TimelineItem } from "../lib/timeline";
import { markItemsRead, markItemsUnread } from "../model/read";
import type { FeedView } from "../model/useFeedView";

const styles = stylex.create({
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
});

const entriesOf = (list: readonly TimelineItem[]) => list.map((item) => ({ feedId: item.feed.key, itemId: item.id }));

type PostsToolbarProps = {
  view: FeedView;
  refreshing: boolean;
  onRefresh: () => void;
};

/** The line above the posts: select all, the unread filter, and refresh, or the read buttons once posts are picked. */
export function PostsToolbar({ view, refreshing, onRefresh }: PostsToolbarProps) {
  const copy = useLanguage().feed;
  const { items, chosen, unreadOnly, noUnread } = view;
  const allChosen = items.length > 0 && chosen.length === items.length;

  function markChosenRead() {
    const fresh = entriesOf(chosen.filter(view.isUnread));
    view.clearPicks();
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
    view.clearPicks();
  }

  return (
    <div {...stylex.props(styles.paneHeader)}>
      <div {...stylex.props(styles.paneTools)}>
        <Checkbox
          aria-label={copy.selectAllPosts}
          checked={allChosen}
          indeterminate={chosen.length > 0 && !allChosen}
          disabled={items.length === 0}
          onCheckedChange={(checked) => view.pickAll(checked === true)}
        />
        {/* With nothing unread there is nothing to filter to. It stays on while pressed, so it can be switched off. */}
        <Toggle
          size="sm"
          pressed={unreadOnly}
          disabled={noUnread}
          onPressedChange={view.changeUnreadOnly}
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
                    onClick={onRefresh}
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
  );
}
