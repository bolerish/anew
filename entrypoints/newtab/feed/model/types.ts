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

export type FeedItem = z.infer<typeof feedItemSchema>;
export type FeedState = z.infer<typeof feedStateSchema>;
export type FeedCache = z.infer<typeof feedCacheSchema>;
export type FeedError = NonNullable<FeedState["error"]>;
