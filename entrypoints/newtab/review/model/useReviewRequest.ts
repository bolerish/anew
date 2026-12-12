import { toast } from "@bolerish/ui/toast";
import { useEffect, useRef } from "react";
import { useLanguage } from "~shared/lib/preferences";

import { REVIEW_URL, claimReviewRequest } from "./review";

const TOAST_ID = "review-request";

/**
 * Ask once, a few days after first use, for a Chrome Web Store review. Only the Chrome build asks.
 *
 * @param announced - Whether this open claimed the update announcement; undefined while that claim is pending. An
 *   open that shows the announcement does not also ask.
 * @example
 * const announced = useUpdateAnnouncement(updates.open);
 * useReviewRequest(announced);
 */
export function useReviewRequest(announced: boolean | undefined) {
  const copy = useLanguage().feedback;
  const requested = useRef(false);
  useEffect(() => {
    if (!import.meta.env.CHROME || announced === undefined || requested.current) return;
    requested.current = true;
    void claimReviewRequest({ now: Date.now(), canAsk: !announced })
      .then((ask) => {
        if (!ask) return;
        toast.add({
          id: TOAST_ID,
          title: copy.reviewTitle,
          description: copy.reviewDescription,
          timeout: 0,
          actionProps: {
            children: copy.reviewAction,
            onClick: () => {
              window.open(REVIEW_URL, "_blank", "noopener");
              toast.close(TOAST_ID);
            },
          },
        });
      })
      .catch(console.error);
  }, [announced, copy]);
}
