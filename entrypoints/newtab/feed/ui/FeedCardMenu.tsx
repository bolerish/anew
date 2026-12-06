import { colorVars, motionVars, radiusVars, sizeVars, spacingVars } from "@bolerish/tokens/semantic.stylex";
import { Button } from "@bolerish/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuSub,
  DropdownMenuSubContent,
  DropdownMenuSubTrigger,
  DropdownMenuTrigger,
} from "@bolerish/ui/dropdown-menu";
import {
  CheckIcon,
  CircleIcon,
  DotsThreeIcon,
  EyeSlashIcon,
  FolderSimpleIcon,
  MinusCircleIcon,
} from "@phosphor-icons/react";
import * as stylex from "@stylexjs/stylex";
import { useLanguage } from "~shared/lib/preferences";

import type { FeedGroup } from "../lib/sources";
import type { TimelineItem } from "../lib/timeline";
import { useFolderLabel } from "./messages";

const styles = stylex.create({
  // Shown while the card is hovered or the menu has focus or is open, so the list stays calm.
  slot: {
    position: "absolute",
    top: spacingVars.space2,
    insetInlineEnd: spacingVars.space2,
    zIndex: 1,
    // A chip of its own, since it can sit over the thumbnail.
    backgroundColor: colorVars.bgSurface,
    borderRadius: radiusVars.md,
    opacity: { default: 0, ":is(article:hover *)": 1, ":focus-within": 1, ":has([data-popup-open])": 1 },
    transitionProperty: "opacity",
    transitionDuration: motionVars.durationFast,
  },
  icon: { width: sizeVars.iconMd, height: sizeVars.iconMd },
  danger: { color: colorVars.fgFeedbackError },
});

type FeedCardMenuProps = {
  groups: readonly FeedGroup[];
  item: TimelineItem;
  read: boolean;
  onHide: () => void;
  onMove: (groupId: string) => void;
  onToggleRead: () => void;
  onUnfollow: () => void;
};

/** What can be done with one post or the RSS it came from. */
export function FeedCardMenu({ groups, item, read, onHide, onMove, onToggleRead, onUnfollow }: FeedCardMenuProps) {
  const copy = useLanguage().feed;
  const folderLabel = useFolderLabel();
  const otherFolders = groups.filter((group) => group.id !== item.feed.groupId);
  return (
    <div {...stylex.props(styles.slot)}>
      <DropdownMenu>
        <DropdownMenuTrigger
          render={
            <Button
              size="icon"
              variant="ghost"
              aria-label={`${copy.postActions}: ${item.title}`}
              style={{ height: sizeVars.controlSm, width: sizeVars.controlSm }}
            >
              <DotsThreeIcon weight="bold" aria-hidden="true" {...stylex.props(styles.icon)} />
            </Button>
          }
        />
        <DropdownMenuContent align="end">
          <DropdownMenuItem onClick={onToggleRead}>
            {read ? <CircleIcon aria-hidden="true" /> : <CheckIcon aria-hidden="true" />}
            {read ? copy.markUnread : copy.markRead}
          </DropdownMenuItem>
          <DropdownMenuItem onClick={onHide}>
            <EyeSlashIcon aria-hidden="true" />
            {copy.hideFeed}
          </DropdownMenuItem>
          {otherFolders.length > 0 ? (
            <DropdownMenuSub>
              <DropdownMenuSubTrigger>
                <FolderSimpleIcon aria-hidden="true" />
                {copy.moveToFolder}
              </DropdownMenuSubTrigger>
              <DropdownMenuSubContent side="right" align="start" alignOffset={-4} sideOffset={2}>
                {otherFolders.map((group) => (
                  <DropdownMenuItem key={group.id} onClick={() => onMove(group.id)}>
                    {folderLabel(group.id, group.title)}
                  </DropdownMenuItem>
                ))}
              </DropdownMenuSubContent>
            </DropdownMenuSub>
          ) : null}
          <DropdownMenuSeparator />
          <DropdownMenuItem onClick={onUnfollow}>
            <MinusCircleIcon aria-hidden="true" />
            <span {...stylex.props(styles.danger)}>{copy.unfollow}</span>
          </DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>
    </div>
  );
}
