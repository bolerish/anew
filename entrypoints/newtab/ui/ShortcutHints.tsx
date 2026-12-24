import { colorVars, sizeVars, spacingVars, typo } from "@bolerish/tokens/semantic.stylex";
import { Kbd, KbdGroup } from "@bolerish/ui/kbd";
import * as stylex from "@stylexjs/stylex";
import { useStorageValue } from "~shared/hooks/useStorageValue";
import { useLanguage, usePreferences } from "~shared/lib/preferences";

import { getInitialShortcutSettings, shortcutStorage } from "../settings/shortcut";

const styles = stylex.create({
  hints: {
    marginInlineEnd: "auto",
    // As far in as the engine icon of the search field above, so the first key stands under it.
    paddingInlineStart: `calc((${sizeVars.controlSm} - ${sizeVars.iconMd}) / 2 + ${spacingVars.space1})`,
    display: { default: "none", "@media (min-width: 700px)": "flex" },
    flexWrap: "wrap",
    justifyContent: "flex-start",
    gap: spacingVars.space4,
    color: colorVars.fgSecondary,
    fontSize: typo.fontSizeXs,
  },
  hideHints: { visibility: "hidden", pointerEvents: "none" },
  hint: { display: "inline-flex", alignItems: "center", gap: spacingVars.space2 },
});

/** The keys that work on the page showing, listed in the footer. Hidden ones keep their space. */
export function ShortcutHints({ isBookmarkView }: { isBookmarkView: boolean }) {
  const UI_LANGUAGE = useLanguage();
  const preferences = usePreferences();
  const shortcutSettings = useStorageValue(shortcutStorage, getInitialShortcutSettings);

  return (
    <div {...stylex.props(styles.hints, !shortcutSettings.showShortcutHints && styles.hideHints)}>
      {isBookmarkView ? (
        <>
          {preferences.searchEnabled ? <ShortcutHint keys={["/"]} label={UI_LANGUAGE.search.label} /> : null}
          <ShortcutHint keys={["E"]} label={UI_LANGUAGE.bookmark.editMode} />
          <ShortcutHint keys={["↑", "↓", "←", "→"]} label={UI_LANGUAGE.bookmark.moveSelection} />
        </>
      ) : (
        // The reader has no edit mode, but "/" still jumps to its search and the arrows still move.
        <>
          <ShortcutHint keys={["/"]} label={UI_LANGUAGE.search.label} />
          <ShortcutHint keys={["↑", "↓", "←", "→"]} label={UI_LANGUAGE.bookmark.moveSelection} />
        </>
      )}
      {preferences.rssEnabled ? (
        <ShortcutHint
          keys={[isBookmarkView ? "R" : "B"]}
          label={isBookmarkView ? UI_LANGUAGE.feed.feeds : UI_LANGUAGE.settings.bookmarks}
        />
      ) : null}
    </div>
  );
}

function ShortcutHint({ keys, label }: { keys: readonly string[]; label: string }) {
  return (
    <span {...stylex.props(styles.hint)}>
      <KbdGroup>
        {keys.map((key) => (
          <Kbd key={key}>{key}</Kbd>
        ))}
      </KbdGroup>
      <span>{label}</span>
    </span>
  );
}
