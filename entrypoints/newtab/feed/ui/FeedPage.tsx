import { spacingVars } from "@bolerish/tokens/semantic.stylex";
import { toast } from "@bolerish/ui/toast";
import * as stylex from "@stylexjs/stylex";
import { useState } from "react";
import { useLanguage } from "~shared/lib/preferences";

import type { FeedSource } from "../lib/sources";
import { markItemsRead, useReadState } from "../model/read";
import { useFeedNavigation } from "../model/useFeedNavigation";
import { useFeeds } from "../model/useFeeds";
import { useFeedView } from "../model/useFeedView";
import { AccessBanner } from "./AccessBanner";
import { FeedSearch } from "./FeedSearch";
import { FeedSidebar } from "./FeedSidebar";
import { PostList } from "./PostList";
import { PostsToolbar } from "./PostsToolbar";
import { SourcesDialog } from "./SourcesDialog";
import { UnfollowDialog } from "./UnfollowDialog";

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
});

/** The RSS page: newest posts from the chosen bookmark folders, grouped by day for the last week and by month before that. */
export function FeedPage() {
  const copy = useLanguage().feed;
  const { bookmarkTree, settings, sources, cache, refreshing, refresh, access } = useFeeds();
  const read = useReadState();
  const view = useFeedView(sources, cache, read);
  useFeedNavigation();
  const [sourcesOpen, setSourcesOpen] = useState(false);
  const [unfollowing, setUnfollowing] = useState<FeedSource | null>(null);

  async function refreshAll() {
    const failed = await refresh(true);
    // A site that could not be reached is worth saying so; waiting for access is already shown by the banner.
    if (failed > 0) toast.add({ id: "feed-refresh", type: "error", title: copy.refreshFailed(failed) });
  }

  return (
    <section aria-label={copy.feeds} {...stylex.props(styles.root)}>
      <div {...stylex.props(styles.searchRow)}>
        <div {...stylex.props(styles.search)}>
          <FeedSearch
            items={view.allPosts}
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
          unread={view.unread}
          value={view.view}
          onAddFolder={() => setSourcesOpen(true)}
          onChange={view.changeView}
        />
        <div {...stylex.props(styles.pane)}>
          {sources.feeds.length > 0 ? (
            <PostsToolbar view={view} refreshing={refreshing} onRefresh={() => void refreshAll()} />
          ) : null}
          <PostList
            view={view}
            sources={sources}
            read={read}
            refreshing={refreshing}
            onChooseFolders={() => setSourcesOpen(true)}
            onUnfollow={setUnfollowing}
          />
        </div>
      </div>
      <UnfollowDialog feed={unfollowing} onClose={() => setUnfollowing(null)} />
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
