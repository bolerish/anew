import { colorVars, radiusVars, spacingVars, typo } from "@bolerish/tokens/semantic.stylex";
import { Button } from "@bolerish/ui/button";
import * as stylex from "@stylexjs/stylex";
import { useLanguage } from "~shared/lib/preferences";

const styles = stylex.create({
  root: {
    display: "flex",
    alignItems: "center",
    justifyContent: "space-between",
    gap: spacingVars.space3,
    // Inset on the left like the search field, and run to the right edge like its underline.
    marginInlineStart: spacingVars.space4,
    marginInlineEnd: 0,
    marginBottom: spacingVars.space2,
    paddingBlock: spacingVars.space2,
    paddingInline: spacingVars.space3,
    borderRadius: radiusVars.md,
    backgroundColor: colorVars.bgSubtle,
    color: colorVars.fgSecondary,
    fontSize: typo.fontSizeSm,
  },
});

/** Bookmarks added elsewhere cannot ask for site access themselves, so one click here allows them all. */
export function AccessBanner({ count, onAllow }: { count: number; onAllow: () => void }) {
  const copy = useLanguage().feed;
  return (
    <div {...stylex.props(styles.root)}>
      <output>{copy.accessNeeded(count)}</output>
      <Button size="sm" variant="outline" onClick={onAllow}>
        {copy.allowAccess}
      </Button>
    </div>
  );
}
