import { expect, test } from "vitest";

import { REVIEW_DELAY_MS, claimReviewRequest } from "./review";

test("two tabs opening together after the delay ask only once", async () => {
  await claimReviewRequest({ now: 0, canAsk: true });

  const answers = await Promise.all([
    claimReviewRequest({ now: REVIEW_DELAY_MS, canAsk: true }),
    claimReviewRequest({ now: REVIEW_DELAY_MS, canAsk: true }),
  ]);

  expect(answers.filter(Boolean)).toHaveLength(1);
});
