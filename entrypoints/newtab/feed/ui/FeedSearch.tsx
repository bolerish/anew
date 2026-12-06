import { colorVars, sizeVars, typo } from "@bolerish/tokens/semantic.stylex";
import { MagnifyingGlassIcon } from "@phosphor-icons/react";
import * as stylex from "@stylexjs/stylex";
import { useState } from "react";
import { SearchField } from "~newtab/search/ui/SearchField";
import { useLanguage } from "~shared/lib/preferences";

import type { TimelineItem } from "../lib/timeline";

const MAX_RESULTS = 20;

const styles = stylex.create({
  icon: {
    display: "flex",
    alignItems: "center",
    justifyContent: "center",
    width: sizeVars.controlSm,
    height: sizeVars.controlSm,
    color: colorVars.fgSecondary,
  },
  result: { display: "grid", minWidth: 0 },
  source: {
    color: colorVars.fgSecondary,
    fontSize: typo.fontSizeXs,
    overflow: "hidden",
    textOverflow: "ellipsis",
    whiteSpace: "nowrap",
  },
});

function matches(item: TimelineItem, query: string) {
  return [item.title, item.summary, item.feed.title].some((text) => text.toLowerCase().includes(query));
}

/** Same search field as the bookmark page, but it looks through the posts and choosing one opens it. */
export function FeedSearch({
  items,
  onOpen,
}: {
  items: readonly TimelineItem[];
  onOpen: (item: TimelineItem) => void;
}) {
  const copy = useLanguage().feed;
  const [query, setQuery] = useState("");
  const normalized = query.trim().toLowerCase();
  const results = normalized ? items.filter((item) => matches(item, normalized)).slice(0, MAX_RESULTS) : [];
  return (
    <SearchField<TimelineItem>
      ariaLabel={copy.searchPosts}
      emptyLabel={copy.noPostResults}
      items={results}
      placeholder={copy.searchPosts}
      value={query}
      itemKey={(item) => `${item.feed.key}:${item.id}`}
      itemLabel={(item) => item.title}
      flushEnd
      startAddon={
        <span aria-hidden="true" {...stylex.props(styles.icon)}>
          <MagnifyingGlassIcon />
        </span>
      }
      onSelect={onOpen}
      onValueChange={setQuery}
      renderItem={(item) => (
        <span {...stylex.props(styles.result)}>
          <span>{item.title}</span>
          <span {...stylex.props(styles.source)}>{item.feed.title}</span>
        </span>
      )}
    />
  );
}
