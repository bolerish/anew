import { z } from "zod";
import { validateStorage } from "~shared/lib/validated-storage";
import { withMinWriteLock } from "~shared/lib/write-lock";

import { storage } from "#imports";

/** How long someone uses Anew before it asks, once, for a review. */
export const REVIEW_DELAY_MS = 3 * 24 * 60 * 60 * 1000;

/** The Chrome Web Store reviews page for Anew. */
export const REVIEW_URL = "https://chromewebstore.google.com/detail/ldneponnlimkbgkfnafacikfdoijkmph/reviews";

const reviewStateSchema = z
  .object({
    /** The first new-tab open that knew about the review request; null until then. */
    firstSeenAt: z.number().nonnegative().nullable().catch(null),
    /** Set the moment the request is shown, so it is never shown again. */
    asked: z.boolean().catch(false),
  })
  .catch({ firstSeenAt: null, asked: false });

type ReviewState = z.output<typeof reviewStateSchema>;

const reviewStorage = validateStorage(
  storage.defineItem<ReviewState>("local:newtab:review:v1", { fallback: { firstSeenAt: null, asked: false } }),
  reviewStateSchema,
);

/**
 * Decide whether this new-tab open shows the review request, and record the answer before anyone can see it.
 *
 * The first open starts the clock. Once {@link REVIEW_DELAY_MS} has passed, the first open that may ask claims the
 * request and marks it asked in the same locked write, so two tabs opening together cannot both show it.
 *
 * @param options.now - The time of this open, in milliseconds since the epoch.
 * @param options.canAsk - False on an open that already shows something else, such as the update announcement; the
 *   clock still starts, but the request waits for a later open.
 * @returns True when this open should show the request.
 * @example
 * if (await claimReviewRequest({ now: Date.now(), canAsk: true })) showReviewRequest();
 */
export function claimReviewRequest({ now, canAsk }: { now: number; canAsk: boolean }): Promise<boolean> {
  return withMinWriteLock(async () => {
    const state = await reviewStorage.getValue();
    if (state.asked) return false;
    if (state.firstSeenAt === null) {
      await reviewStorage.setValue({ ...state, firstSeenAt: now });
      return false;
    }
    if (!canAsk || now - state.firstSeenAt < REVIEW_DELAY_MS) return false;
    await reviewStorage.setValue({ ...state, asked: true });
    return true;
  });
}
