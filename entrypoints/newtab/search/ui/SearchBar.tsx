import { colorVars, typo } from "@bolerish/tokens/semantic.stylex";
import * as stylex from "@stylexjs/stylex";
import { resolvePageIconUrl } from "~newtab/bookmark/lib/item-view";
import type { BookmarkItem } from "~newtab/bookmark/model/types";
import { ItemIcon } from "~newtab/bookmark/ui/ItemIcon";
import { EngineSelect } from "~newtab/settings/ui/Preferences";
import { useLanguage } from "~shared/lib/preferences";

import { SearchField } from "./SearchField";

const styles = stylex.create({
  result: { display: "grid", minWidth: 0 },
  url: {
    color: colorVars.fgSecondary,
    fontSize: typo.fontSizeXs,
    overflow: "hidden",
    textOverflow: "ellipsis",
    whiteSpace: "nowrap",
  },
});

type SearchBarProps = {
  results: BookmarkItem[];
  onSearch: () => Promise<void>;
  onValueChange: (value: string) => void;
  value: string;
};

/** Bookmark search: results are bookmarks, choosing one opens it, and Enter searches the web. */
export function SearchBar({ onSearch, onValueChange, value, results }: SearchBarProps) {
  const UI_LANGUAGE = useLanguage();
  return (
    <SearchField<BookmarkItem>
      ariaLabel={UI_LANGUAGE.search.label}
      emptyLabel={UI_LANGUAGE.bookmark.noResults}
      items={results}
      placeholder={UI_LANGUAGE.search.placeholder}
      value={value}
      itemKey={(item) => item.id}
      itemLabel={(item) => item.title}
      startAddon={<EngineSelect compact />}
      onSelect={(item) => window.location.assign(item.url)}
      onSubmit={() => void onSearch()}
      onValueChange={onValueChange}
      renderItem={(item) => (
        <>
          <span aria-hidden="true">
            <ItemIcon icon={resolvePageIconUrl(item.url)} label={item.title || item.url} />
          </span>
          <span {...stylex.props(styles.result)}>
            <span>{item.title || item.url}</span>
            <span {...stylex.props(styles.url)}>{item.url}</span>
          </span>
        </>
      )}
    />
  );
}
