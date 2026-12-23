import { colorVars, sizeVars, spacingVars, typo } from "@bolerish/tokens/semantic.stylex";
import {
  Breadcrumb,
  BreadcrumbList,
  BreadcrumbItem,
  BreadcrumbPage,
  BreadcrumbSeparator,
} from "@bolerish/ui/breadcrumb";
import { Button, type ButtonProps } from "@bolerish/ui/button";
import { Drawer, DrawerContent, DrawerTitle, DrawerTrigger, DrawerClose } from "@bolerish/ui/drawer";
import { Separator } from "@bolerish/ui/separator";
import { Tooltip, TooltipProvider, TooltipTrigger, TooltipContent } from "@bolerish/ui/tooltip";
import { GearSixIcon, XIcon } from "@phosphor-icons/react";
import * as stylex from "@stylexjs/stylex";
import type { Dispatch, SetStateAction } from "react";
import { weatherMessages } from "~shared/i18n/weather";
import { useLanguage, usePreferences } from "~shared/lib/preferences";
import { Stack } from "~shared/ui/stack/Stack";

import { useUpdateAnnouncement } from "../../changelog/model/useUpdateAnnouncement";
import { useUpdatesPage } from "../../changelog/model/useUpdatesPage";
import { useReviewRequest } from "../../review";
import { WeatherSettings } from "../../weather/ui/WeatherSettings";
import { CornerRadiusField } from "../appearance/ui/CornerRadius";
import { FontField } from "../appearance/ui/FontField";
import { ThemeSelect } from "../appearance/ui/ThemeSelect";
import { BackupSetting } from "../backup";
import { Date, Time } from "../format";
import { useSettingsNavigation } from "../model/useSettingsNavigation";
import { Shortcut } from "../shortcut";
import {
  LanguageSetting,
  EngineSetting,
  MotionSetting,
  RssSetting,
  WidthSetting,
  FolderDividersSetting,
} from "./Preferences";
import { SettingsHome } from "./SettingsHome";
import { settingsStyles } from "./styles";
import { UpdatesDialog } from "./UpdatesDialog";

const styles = stylex.create({
  heading: {
    color: colorVars.fgPrimary,
    fontWeight: typo.fontWeightSemibold,
    fontFamily: typo.fontFamilyHeading,
    fontSize: `calc(${typo.fontSizeSm} / var(--mds-content-scale, 1) * var(--mds-heading-scale, 1))`,
  },
  current: {
    display: "inline-flex",
    alignItems: "center",
    height: sizeVars.controlSm,
    paddingInline: spacingVars.space3,
    borderWidth: sizeVars.stroke,
    borderStyle: "solid",
    borderColor: "transparent",
    lineHeight: typo.lineHeightTight,
  },
  ancestor: { color: colorVars.fgSecondary, fontWeight: typo.fontWeightRegular },
  screen: {
    flexGrow: 1,
    flexShrink: 0,
    "--settings-label-color": colorVars.fgSecondary,
    "--settings-control-width": "100%",
    "--settings-toggle-flex": 1,
    display: "flex",
    flexDirection: "column",
    paddingBlock: spacingVars.space6,
    paddingInline: `calc(${spacingVars.space6} + ${spacingVars.space4})`,
    gap: spacingVars.space6,
  },
  header: {
    display: "grid",
    gridTemplateColumns: `minmax(0, 1fr) ${sizeVars.controlSm}`,
    alignItems: "center",
    gap: spacingVars.space2,
    height: sizeVars.controlLg,
  },
  content: {
    padding: 0,
    backgroundColor: colorVars.bgSurface,
    overflowY: "auto",
    scrollbarGutter: "stable",
  },
  close: { gridColumn: 2 },
  breadcrumbBack: { marginInlineStart: `calc(${spacingVars.space3} * -1)` },
});

type SettingProps = {
  xstyle?: ButtonProps["xstyle"];
  open: boolean;
  onOpenChange: Dispatch<SetStateAction<boolean>>;
};

export function Setting({ open, onOpenChange, xstyle }: SettingProps) {
  const UI_LANGUAGE = useLanguage();
  const updates = useUpdatesPage();
  // The review request waits for the announcement's claim, so one open never shows both.
  useReviewRequest(useUpdateAnnouncement(updates.open));
  return (
    <>
      <Drawer open={open} onOpenChange={onOpenChange} swipeDirection="right" modal={false} overlay="none">
        <TooltipProvider>
          <Tooltip>
            <TooltipTrigger
              render={
                <DrawerTrigger
                  aria-label={UI_LANGUAGE.settings.settings}
                  render={
                    <Button
                      aria-label={UI_LANGUAGE.settings.settings}
                      data-settings-trigger=""
                      variant="outline"
                      size="icon"
                      style={{ height: sizeVars.controlSm, width: sizeVars.controlSm }}
                      xstyle={xstyle}
                    >
                      <GearSixIcon aria-hidden="true" />
                    </Button>
                  }
                />
              }
            />
            <TooltipContent>{UI_LANGUAGE.settings.settings}</TooltipContent>
          </Tooltip>
        </TooltipProvider>
        <DrawerContent xstyle={styles.content}>
          <Stack>
            <Screens onOpenUpdates={updates.open} />
          </Stack>
        </DrawerContent>
      </Drawer>
      <UpdatesDialog open={updates.isOpen} onClose={updates.close} />
    </>
  );
}

function Screens({ onOpenUpdates }: { onOpenUpdates: () => void }) {
  const UI_LANGUAGE = useLanguage();
  const { language } = usePreferences();
  const { stack, navigate } = useSettingsNavigation();
  const labels = UI_LANGUAGE.settings;
  const titles = {
    home: labels.settings,
    theme: labels.theme,
    text: labels.text,
    layout: labels.layout,
    language: labels.language,
    backup: labels.backup,
    motion: labels.motion,
    weather: weatherMessages[language].title,
    dateTime: labels.dateTime,
    search: UI_LANGUAGE.search.label,
    rss: UI_LANGUAGE.feed.feeds,
  };

  return (
    <div {...stylex.props(styles.screen)}>
      <div {...stylex.props(styles.header)}>
        <div {...stylex.props(settingsStyles.hiddenTitle)}>
          <DrawerTitle>{titles[stack.step]}</DrawerTitle>
        </div>
        <Breadcrumb aria-label={labels.settings}>
          <BreadcrumbList>
            {stack.index > 0 ? (
              <>
                <BreadcrumbItem>
                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    xstyle={styles.breadcrumbBack}
                    onClick={() => window.history.back()}
                    aria-label={labels.back}
                  >
                    <span {...stylex.props(styles.heading, styles.ancestor)}>{labels.settings}</span>
                  </Button>
                </BreadcrumbItem>
                <BreadcrumbSeparator />
              </>
            ) : null}
            <BreadcrumbItem>
              <BreadcrumbPage xstyle={[styles.current, stack.index === 0 && styles.breadcrumbBack]}>
                <span {...stylex.props(styles.heading)}>{titles[stack.step]}</span>
              </BreadcrumbPage>
            </BreadcrumbItem>
          </BreadcrumbList>
        </Breadcrumb>
        <DrawerClose
          aria-label={labels.close}
          render={
            <Button
              aria-label={UI_LANGUAGE.settings.close}
              variant="ghost"
              size="icon"
              style={{ height: sizeVars.controlSm, width: sizeVars.controlSm }}
              xstyle={styles.close}
            >
              <XIcon aria-hidden="true" />
            </Button>
          }
        />
      </div>

      <Separator />
      <stack.Render
        home={() => <SettingsHome onNavigate={navigate} onOpenUpdates={onOpenUpdates} />}
        dateTime={() => (
          <div {...stylex.props(settingsStyles.home)}>
            <Date />
            <Time />
          </div>
        )}
        theme={() => <ThemeSelect />}
        text={() => <FontField />}
        layout={() => (
          <div {...stylex.props(settingsStyles.home)}>
            <WidthSetting />
            <CornerRadiusField />
            <FolderDividersSetting />
            <Shortcut />
          </div>
        )}
        language={() => <LanguageSetting />}
        backup={() => <BackupSetting />}
        motion={() => <MotionSetting />}
        weather={() => <WeatherSettings />}
        search={() => <EngineSetting />}
        rss={() => <RssSetting />}
      />
    </div>
  );
}
