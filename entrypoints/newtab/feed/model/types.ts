import { z } from "zod";

export const feedItemSchema = z.object({
  id: z.string(),
  title: z.string(),
  url: z.string(),
  summary: z.string(),
  image: z.string().nullable(),
  publishedAt: z.number(),
});
export const feedStateSchema = z.object({
  fetchedAt: z.number(),
  error: z.enum(["network", "permission", "parse", "tooLarge"]).nullable(),
  /** Where the feed was found when the bookmark points at a site page instead of the feed itself. */
  feedUrl: z.string().nullable().catch(null),
  /** Validators from the server, sent back next time so an unchanged feed costs a tiny reply. */
  etag: z.string().nullable().catch(null),
  lastModified: z.string().nullable().catch(null),
  items: z.array(feedItemSchema),
});
export const feedCacheSchema = z.record(z.string(), feedStateSchema).catch(() => ({}));
/** What a run got for one feed. */
const feedResultSchema = z.object({ key: z.string(), title: z.string(), state: feedStateSchema });
/** Results that were not saved when a page closed, and what the cache held for those feeds when the run started. */
export const leftResultsSchema = z
  .object({ results: z.array(feedResultSchema), before: feedCacheSchema })
  .nullable()
  .catch(null);

export type FeedItem = z.infer<typeof feedItemSchema>;
export type FeedState = z.infer<typeof feedStateSchema>;
export type FeedCache = z.infer<typeof feedCacheSchema>;
export type FeedError = NonNullable<FeedState["error"]>;
export type FeedResult = z.infer<typeof feedResultSchema>;
export type LeftResults = z.infer<typeof leftResultsSchema>;
