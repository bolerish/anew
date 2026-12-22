import { spacingVars } from "@bolerish/tokens/semantic.stylex";
import { FieldGroup } from "@bolerish/ui/field";
import { Field, FieldLabel, FieldDescription } from "@bolerish/ui/field";
import { Select, SelectTrigger, SelectValue, SelectPopup, SelectList, SelectItem } from "@bolerish/ui/select";
import { Slider } from "@bolerish/ui/slider";
import { Switch } from "@bolerish/ui/switch";
import { ToggleGroup, ToggleGroupItem } from "@bolerish/ui/toggle-group";
import * as stylex from "@stylexjs/stylex";
import { EngineLogo, EngineSelect } from "~newtab/search/ui/EngineSelect";
import {
  useLanguage,
  usePreferences,
  updatePreference,
  languages,
  CONTENT_WIDTH,
  RSS_INTERVALS,
} from "~shared/lib/preferences";

const engineStyles = stylex.create({
  fieldHeading: { display: "flex", alignItems: "center", justifyContent: "space-between", gap: spacingVars.space2 },
  visibility: { justifyContent: "space-between" },
  // A choice that takes the width of the panel, its options sharing it equally.
  fill: { width: "100%" },
  option: { flexGrow: 1, flexBasis: 0 },
});

export function LanguageSetting() {
  const labels = useLanguage().settings;
  const { language } = usePreferences();
  return (
    <Field>
      <FieldLabel id="language-label">{labels.language}</FieldLabel>
      <Select
        value={language}
        onValueChange={(value) => {
          if (value && Object.hasOwn(languages, value)) void updatePreference("language", value);
        }}
      >
        <SelectTrigger aria-labelledby="language-label" xstyle={engineStyles.fill}>
          <SelectValue>{(value) => languages[value as keyof typeof languages]}</SelectValue>
        </SelectTrigger>
        <SelectPopup>
          <SelectList>
            {Object.entries(languages).map(([value, label]) => (
              <SelectItem key={value} value={value}>
                {label}
              </SelectItem>
            ))}
          </SelectList>
        </SelectPopup>
      </Select>
    </Field>
  );
}
export function WidthSetting() {
  const labels = useLanguage().settings;
  const { width } = usePreferences();
  return (
    <Field>
      <div {...stylex.props(engineStyles.fieldHeading)}>
        <FieldLabel id="width-label">{labels.contentWidth}</FieldLabel>
        <output>{width}%</output>
      </div>
      <FieldDescription id="width-description">{labels.contentWidthDescription}</FieldDescription>
      <Slider
        min={CONTENT_WIDTH.min}
        max={CONTENT_WIDTH.max}
        step={1}
        value={width}
        aria-labelledby="width-label"
        aria-describedby="width-description"
        getAriaLabel={() => labels.contentWidth}
        onValueChange={(value) => {
          if (typeof value === "number") void updatePreference("width", value);
        }}
      />
    </Field>
  );
}
export function EngineSetting() {
  const labels = useLanguage().settings;
  const { searchEnabled, engineDisplay, engine } = usePreferences();
  return (
    <FieldGroup>
      <Field orientation="horizontal" xstyle={engineStyles.visibility}>
        <FieldLabel htmlFor="search-enabled">{useLanguage().search.label}</FieldLabel>
        <Switch
          id="search-enabled"
          checked={searchEnabled}
          onCheckedChange={(value) => void updatePreference("searchEnabled", value)}
        />
      </Field>
      {searchEnabled ? (
        <>
          <Field>
            <FieldLabel>{labels.searchEngine}</FieldLabel>
            <EngineSelect />
          </Field>
          <Field>
            <FieldLabel id="engine-display-label">{labels.engineDisplay}</FieldLabel>
            <ToggleGroup
              size="sm"
              variant="soft"
              xstyle={engineStyles.fill}
              aria-labelledby="engine-display-label"
              value={[engineDisplay]}
              onValueChange={(values) => {
                const value = values[0];
                if (value === "logo" || value === "none" || value === "letter")
                  void updatePreference("engineDisplay", value);
              }}
            >
              <ToggleGroupItem value="none" xstyle={engineStyles.option}>
                {labels.none}
              </ToggleGroupItem>
              <ToggleGroupItem value="logo" aria-label={labels.icons} title={labels.icons} xstyle={engineStyles.option}>
                <EngineLogo engine={engine} />
              </ToggleGroupItem>
              <ToggleGroupItem
                value="letter"
                aria-label={labels.initialLetter}
                title={labels.initialLetter}
                xstyle={engineStyles.option}
              >
                {engine[0].toUpperCase()}
              </ToggleGroupItem>
            </ToggleGroup>
          </Field>
        </>
      ) : null}
    </FieldGroup>
  );
}

/** The unit-formatted length of an interval: "30m", "1h", or "30분", "1시간". */
function intervalLabel(minutes: number, language: string) {
  const hours = minutes >= 60;
  return new Intl.NumberFormat(language, {
    style: "unit",
    unit: hours ? "hour" : "minute",
    unitDisplay: "narrow",
  }).format(hours ? minutes / 60 : minutes);
}

export function RssSetting() {
  const labels = useLanguage().settings;
  const { feed } = useLanguage();
  const { rssEnabled, rssInterval, rssGifAutoplay, language } = usePreferences();
  return (
    <FieldGroup>
      <Field>
        <div {...stylex.props(engineStyles.fieldHeading)}>
          <FieldLabel htmlFor="rss-enabled">{feed.feeds}</FieldLabel>
          <Switch
            id="rss-enabled"
            checked={rssEnabled}
            aria-describedby="rss-description"
            onCheckedChange={(value) => void updatePreference("rssEnabled", value)}
          />
        </div>
        <FieldDescription id="rss-description">{labels.rssDescription}</FieldDescription>
      </Field>
      {rssEnabled ? (
        <Field>
          <FieldLabel id="rss-interval-label">{labels.rssInterval}</FieldLabel>
          <FieldDescription id="rss-interval-description">{labels.rssIntervalDescription}</FieldDescription>
          <ToggleGroup
            size="sm"
            variant="soft"
            xstyle={engineStyles.fill}
            aria-labelledby="rss-interval-label"
            aria-describedby="rss-interval-description"
            value={[String(rssInterval)]}
            onValueChange={(values) => {
              const minutes = RSS_INTERVALS.find((candidate) => String(candidate) === values[0]);
              if (minutes) void updatePreference("rssInterval", minutes);
            }}
          >
            {RSS_INTERVALS.map((minutes) => (
              <ToggleGroupItem key={minutes} value={String(minutes)} xstyle={engineStyles.option}>
                {intervalLabel(minutes, language)}
              </ToggleGroupItem>
            ))}
          </ToggleGroup>
        </Field>
      ) : null}
      {rssEnabled ? (
        <Field>
          <div {...stylex.props(engineStyles.fieldHeading)}>
            <FieldLabel htmlFor="rss-gif-autoplay">{labels.rssGifAutoplay}</FieldLabel>
            <Switch
              id="rss-gif-autoplay"
              checked={rssGifAutoplay}
              aria-describedby="rss-gif-autoplay-description"
              onCheckedChange={(value) => void updatePreference("rssGifAutoplay", value)}
            />
          </div>
          <FieldDescription id="rss-gif-autoplay-description">{labels.rssGifAutoplayDescription}</FieldDescription>
        </Field>
      ) : null}
    </FieldGroup>
  );
}

export function MotionSetting() {
  const labels = useLanguage().settings;
  const { motion } = usePreferences();
  return (
    <Field>
      <FieldLabel id="motion-label">{labels.motion}</FieldLabel>
      <FieldDescription id="motion-description">{labels.motionDescription}</FieldDescription>
      <ToggleGroup
        variant="soft"
        size="sm"
        xstyle={engineStyles.fill}
        aria-labelledby="motion-label"
        aria-describedby="motion-description"
        value={[motion]}
        onValueChange={(values) => {
          const value = values[0];
          if (value === "system" || value === "on" || value === "off") void updatePreference("motion", value);
        }}
      >
        <ToggleGroupItem
          value="system"
          aria-label={labels.motionSystem}
          title={labels.motionSystem}
          xstyle={engineStyles.option}
        >
          {labels.motionSystem}
        </ToggleGroupItem>
        <ToggleGroupItem
          value="on"
          aria-label={labels.motionAllow}
          title={labels.motionAllow}
          xstyle={engineStyles.option}
        >
          {labels.motionAllow}
        </ToggleGroupItem>
        <ToggleGroupItem
          value="off"
          aria-label={labels.motionReduce}
          title={labels.motionReduce}
          xstyle={engineStyles.option}
        >
          {labels.motionReduce}
        </ToggleGroupItem>
      </ToggleGroup>
    </Field>
  );
}

export function FolderDividersSetting() {
  const labels = useLanguage().settings;
  const { folderDividers } = usePreferences();
  return (
    <Field>
      <div {...stylex.props(engineStyles.fieldHeading)}>
        <FieldLabel id="folder-dividers-label">{labels.folderDividers}</FieldLabel>
        <Switch
          aria-labelledby="folder-dividers-label"
          checked={folderDividers}
          onCheckedChange={(checked) => void updatePreference("folderDividers", checked)}
        />
      </div>
    </Field>
  );
}
