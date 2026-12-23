import { colorVars, sizeVars, spacingVars, typo } from "@bolerish/tokens/semantic.stylex";
import { Badge } from "@bolerish/ui/badge";
import { Button } from "@bolerish/ui/button";
import { Separator } from "@bolerish/ui/separator";
import { CaretRightIcon, PaintBrushIcon, SlidersHorizontalIcon, WrenchIcon } from "@phosphor-icons/react";
import * as stylex from "@stylexjs/stylex";
import type { ReactNode } from "react";
import { weatherMessages } from "~shared/i18n/weather";
import { useLanguage, usePreferences } from "~shared/lib/preferences";

import { browser } from "#imports";

import type { SettingsPage } from "../model/useSettingsNavigation";
import { settingsStyles } from "./styles";

const styles = stylex.create({
  linkLabel: { display: "inline-flex", alignItems: "center", gap: spacingVars.space2 },
  navigation: { marginInline: `calc(${spacingVars.space4} * -1)` },
  navigationList: {
    display: "grid",
    gap: 0,
    paddingBlock: spacingVars.space1,
    marginInlineStart: `calc(${sizeVars.iconMd} + ${spacingVars.space2})`,
  },
  sectionIcon: { width: sizeVars.iconMd, height: sizeVars.iconMd },
  sectionHeading: {
    display: "flex",
    alignItems: "center",
    gap: spacingVars.space2,
    color: colorVars.fgSecondary,
    fontWeight: typo.fontWeightSemibold,
    fontFamily: typo.fontFamilyHeading,
    fontSize: `calc(${typo.fontSizeSm} / var(--mds-content-scale, 1) * var(--mds-heading-scale, 1))`,
    marginBottom: spacingVars.space2,
  },
});

/** Lists the settings pages by section, and the update history with the installed version. */
export function SettingsHome({
  onNavigate,
  onOpenUpdates,
}: {
  onNavigate: (page: SettingsPage) => void;
  onOpenUpdates: () => void;
}) {
  const { language } = usePreferences();
  const weatherLabel = weatherMessages[language].title;
  const { settings: labels, search, feed } = useLanguage();

  const sections: { title: string; icon: ReactNode; items: [SettingsPage, string][] }[] = [
    {
      title: labels.appearance,
      icon: <PaintBrushIcon aria-hidden="true" {...stylex.props(styles.sectionIcon)} />,
      items: [
        ["theme", labels.theme],
        ["text", labels.text],
        ["layout", labels.layout],
      ],
    },
    {
      title: labels.tools,
      icon: <WrenchIcon aria-hidden="true" {...stylex.props(styles.sectionIcon)} />,
      items: [
        ["dateTime", labels.dateTime],
        ["weather", weatherLabel],
        ["search", search.label],
        ["rss", feed.feeds],
      ],
    },
    {
      title: labels.usage,
      icon: <SlidersHorizontalIcon aria-hidden="true" {...stylex.props(styles.sectionIcon)} />,
      items: [
        ["language", labels.language],
        ["motion", labels.motion],
      ],
    },
  ];
  return (
    <div {...stylex.props(settingsStyles.home)}>
      {sections.map(({ title, icon, items }) => (
        <section key={title}>
          <h2 {...stylex.props(styles.sectionHeading)}>
            {icon} {title}
          </h2>
          <div {...stylex.props(styles.navigationList)}>
            {/* In the order of the alphabet of the language, so an entry is found by its name. */}
            {items
              .toSorted(([, a], [, b]) => a.localeCompare(b, language))
              .map(([page, label]) => (
                <Button
                  key={page}
                  type="button"
                  variant="ghost"
                  align="space-between"
                  xstyle={styles.navigation}
                  onClick={() => onNavigate(page)}
                >
                  {label}
                  <CaretRightIcon aria-hidden="true" />
                </Button>
              ))}
          </div>
        </section>
      ))}

      <Separator />
      <div {...stylex.props(styles.navigationList)}>
        {/* Handles all the settings together, so it sits apart from them, next to the update history. */}
        <Button
          type="button"
          variant="ghost"
          align="space-between"
          xstyle={styles.navigation}
          onClick={() => onNavigate("backup")}
        >
          {labels.backup}
          <CaretRightIcon aria-hidden="true" />
        </Button>
        <Button type="button" variant="ghost" align="space-between" xstyle={styles.navigation} onClick={onOpenUpdates}>
          <span {...stylex.props(styles.linkLabel)}>
            {labels.updates}
            <Badge variant="secondary">{browser.runtime.getManifest().version}</Badge>
          </span>
          <CaretRightIcon aria-hidden="true" />
        </Button>
      </div>
    </div>
  );
}
