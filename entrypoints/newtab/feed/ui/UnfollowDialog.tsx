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
import { useLanguage } from "~shared/lib/preferences";

import type { FeedSource } from "../lib/sources";
import { unfollowFeed } from "../model/feedActions";

type UnfollowDialogProps = {
  /** The RSS to unfollow; the dialog is open while there is one. */
  feed: FeedSource | null;
  onClose: () => void;
};

/** Asks before an RSS's bookmark is deleted. */
export function UnfollowDialog({ feed, onClose }: UnfollowDialogProps) {
  const copy = useLanguage().feed;
  return (
    <AlertDialog open={feed !== null} onOpenChange={(open) => !open && onClose()}>
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>{copy.unfollowTitle(feed?.title ?? "")}</AlertDialogTitle>
          <AlertDialogDescription>{copy.unfollowDescription}</AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel>{copy.cancel}</AlertDialogCancel>
          <AlertDialogAction
            onClick={() => {
              if (feed) void unfollowFeed(feed);
              onClose();
            }}
          >
            {copy.unfollow}
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}
