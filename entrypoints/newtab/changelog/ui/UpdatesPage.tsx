import { sizeVars } from "@bolerish/tokens/semantic.stylex";
import { colorVars, spacingVars, typo } from "@bolerish/tokens/semantic.stylex";
import { Badge } from "@bolerish/ui/badge";
import { Button } from "@bolerish/ui/button";
import { ScrollArea, ScrollAreaViewport, ScrollAreaContent } from "@bolerish/ui/scroll-area";
import {
  Timeline,
  TimelineItem,
  TimelineIndicator,
  TimelineContent,
  TimelineTitle,
  TimelineTime,
} from "@bolerish/ui/timeline";
import { CaretLeftIcon } from "@phosphor-icons/react";
import * as stylex from "@stylexjs/stylex";
import { updatesMessages } from "~shared/i18n/updates";
import { useLanguage, usePreferences } from "~shared/lib/preferences";

import { browser } from "#imports";

import { contentLayout } from "../../layout.stylex";
import { getUpdateEntries, getUpdateStatus } from "../model/updates";
const styles = stylex.create({
  page: {
    flex: 1,
    minHeight: 0,
    height: "100%",
    overflow: "hidden",
    minWidth: 0,
    color: colorVars.fgPrimary,
    fontFamily: typo.fontFamilyBody,
  },
  viewport: { minHeight: 0 },
  header: {
    position: "sticky",
    top: 0,
    zIndex: 1,
    backgroundColor: colorVars.bgSurface,
    paddingBlock: spacingVars.space3,
    display: "flex",
    alignItems: "center",
    gap: spacingVars.space3,
    width: "100%",
    minWidth: 0,
  },
  back: { flexShrink: 0 },
  title: {
    fontSize: typo.fontSizeSm,
    margin: 0,
    minWidth: 0,
    lineHeight: typo.lineHeightNormal,
    overflowWrap: "anywhere",
  },
  content: {
    display: "grid",
    gap: spacingVars.space4,
    marginBlock: spacingVars.space6,
    paddingInline: spacingVars.space4,
    paddingBlock: spacingVars.space0_5,
  },
  version: { display: "flex", flexWrap: "wrap", alignItems: "center", gap: spacingVars.space2 },
  releaseSection: { display: "grid", gap: spacingVars.space2, marginTop: spacingVars.space4 },
  releaseHeading: { margin: 0, fontSize: typo.fontSizeSm, fontWeight: typo.fontWeightSemibold },
  sectionTitle: { fontSize: typo.fontSizeSm, fontWeight: typo.fontWeightSemibold, margin: 0 },
  list: { paddingInlineStart: spacingVars.space5, margin: 0, display: "grid", gap: spacingVars.space2 },
  text: { whiteSpace: "pre-wrap", overflowWrap: "anywhere", lineHeight: typo.lineHeightNormal },
});
export function UpdatesPage({ onBack }: { onBack?: () => void }) {
  const { width, language } = usePreferences();
  const copy = updatesMessages[language];
  const entries = getUpdateEntries(language);
  const currentVersion = browser.runtime.getManifest().version;
  const dateFormat = new Intl.DateTimeFormat(language, { dateStyle: "long", timeZone: "UTC" });
  const { settings: labels } = useLanguage();
  return (
    <ScrollArea xstyle={styles.page}>
      <ScrollAreaViewport xstyle={styles.viewport}>
        <ScrollAreaContent xstyle={[contentLayout.page, contentLayout.width(width)]}>
          <header {...stylex.props(styles.header)}>
            {onBack ? (
              <Button
                variant="ghost"
                size="icon"
                style={{ height: sizeVars.controlSm, width: sizeVars.controlSm }}
                xstyle={styles.back}
                aria-label={labels.back}
                title={labels.back}
                onClick={onBack}
              >
                <CaretLeftIcon aria-hidden="true" />
              </Button>
            ) : null}
            <h1 {...stylex.props(styles.title)}>{labels.updates}</h1>
          </header>
          <div {...stylex.props(styles.content)}>
            <Timeline>
              {entries.map((entry) => (
                <TimelineItem key={entry.version}>
                  <TimelineIndicator />
                  <TimelineContent>
                    <TimelineTitle>
                      <div {...stylex.props(styles.version)}>
                        <h2 {...stylex.props(styles.sectionTitle)}>{entry.version}</h2>
                        {getUpdateStatus(entry, entries, currentVersion).current ? (
                          <Badge variant="secondary">{copy.current}</Badge>
                        ) : null}
                        {getUpdateStatus(entry, entries, currentVersion).latest ? (
                          <Badge variant="primary">{copy.latest}</Badge>
                        ) : null}
                      </div>
                    </TimelineTitle>
                    <TimelineTime dateTime={entry.date}>
                      {dateFormat.format(new Date(`${entry.date}T00:00:00Z`))}
                    </TimelineTime>
                    {entry.sections.map((section) => (
                      <div key={section.title} {...stylex.props(styles.releaseSection)}>
                        {section.title ? <h3 {...stylex.props(styles.releaseHeading)}>{section.title}</h3> : null}
                        <ul {...stylex.props(styles.list)}>
                          {section.items.map((item) => (
                            <li key={item}>{item}</li>
                          ))}
                        </ul>
                      </div>
                    ))}
                  </TimelineContent>
                </TimelineItem>
              ))}
            </Timeline>
          </div>
        </ScrollAreaContent>
      </ScrollAreaViewport>
    </ScrollArea>
  );
}
