import { colorVars, spacingVars, typo } from "@bolerish/tokens/semantic.stylex";
import { Button } from "@bolerish/ui/button";
import { Field, FieldDescription, FieldError, FieldGroup, FieldLabel } from "@bolerish/ui/field";
import { Link } from "@bolerish/ui/link";
import { Slider } from "@bolerish/ui/slider";
import { ToggleGroup, ToggleGroupItem } from "@bolerish/ui/toggle-group";
import { ImageIcon, TrashIcon } from "@phosphor-icons/react";
import * as stylex from "@stylexjs/stylex";
import { useRef, useState } from "react";
import { useStorageValue } from "~shared/hooks/useStorageValue";
import { wallpaperMessages } from "~shared/i18n/wallpaper";
import { notifyError } from "~shared/lib/notify-error";
import {
  updatePreference,
  usePreferences,
  WALLPAPER_OPACITY,
  WALLPAPER_SOURCES,
  type Language,
} from "~shared/lib/preferences";

import { useDailyPhoto } from "../model/useDailyPhoto";
import { customImageStorage, removeCustomImage, saveCustomImage, type CustomImageError } from "../model/wallpaper";

const styles = stylex.create({
  fieldHeading: { display: "flex", alignItems: "center", justifyContent: "space-between", gap: spacingVars.space2 },
  fill: { width: "100%" },
  option: { flexGrow: 1, flexBasis: 0 },
  actions: { display: "flex", flexWrap: "wrap", gap: spacingVars.space2 },
  credit: {
    display: "flex",
    flexWrap: "wrap",
    columnGap: spacingVars.space3,
    rowGap: spacingVars.space1,
    color: colorVars.fgSecondary,
    fontSize: typo.fontSizeXs,
  },
});

/** The wallpaper page of the settings: where the photo comes from, how strongly it shows, and its credit. */
export function WallpaperSettings() {
  const { wallpaper, wallpaperOpacity, language } = usePreferences();
  const copy = wallpaperMessages[language];
  return (
    <FieldGroup>
      <Field>
        <FieldLabel id="wallpaper-source-label">{copy.title}</FieldLabel>
        <FieldDescription id="wallpaper-source-description">{copy.description}</FieldDescription>
        <ToggleGroup
          size="sm"
          variant="soft"
          xstyle={styles.fill}
          aria-labelledby="wallpaper-source-label"
          aria-describedby="wallpaper-source-description"
          value={[wallpaper]}
          onValueChange={(values) => {
            const source = WALLPAPER_SOURCES.find((candidate) => candidate === values[0]);
            if (source) void updatePreference("wallpaper", source);
          }}
        >
          {WALLPAPER_SOURCES.map((source) => (
            <ToggleGroupItem key={source} value={source} xstyle={styles.option}>
              {copy[source]}
            </ToggleGroupItem>
          ))}
        </ToggleGroup>
      </Field>
      {wallpaper === "off" ? null : (
        <Field>
          <div {...stylex.props(styles.fieldHeading)}>
            <FieldLabel id="wallpaper-opacity-label">{copy.opacity}</FieldLabel>
            <output>{wallpaperOpacity}%</output>
          </div>
          <FieldDescription id="wallpaper-opacity-description">{copy.opacityDescription}</FieldDescription>
          <Slider
            min={WALLPAPER_OPACITY.min}
            max={WALLPAPER_OPACITY.max}
            step={1}
            value={wallpaperOpacity}
            aria-labelledby="wallpaper-opacity-label"
            aria-describedby="wallpaper-opacity-description"
            getAriaLabel={() => copy.opacity}
            onValueChange={(value) => {
              if (typeof value === "number") void updatePreference("wallpaperOpacity", value);
            }}
          />
        </Field>
      )}
      {wallpaper === "daily" ? <DailyPhotoCredit language={language} /> : null}
      {wallpaper === "custom" ? <CustomImageField language={language} /> : null}
    </FieldGroup>
  );
}

/** Who took today's photo and where it comes from. Shown here only, so the new tab itself stays clean. */
function DailyPhotoCredit({ language }: { language: Language }) {
  const copy = wallpaperMessages[language];
  const { photo, loading } = useDailyPhoto();
  if (loading) return null;
  if (!photo) return <p {...stylex.props(styles.credit)}>{copy.dailyUnavailable}</p>;
  return (
    <p {...stylex.props(styles.credit)}>
      <span>
        {copy.photoBy}{" "}
        <Link variant="current" href={photo.authorUrl} target="_blank" rel="noreferrer">
          {photo.author}
        </Link>
      </span>
      <Link variant="current" href={photo.sourceUrl} target="_blank" rel="noreferrer">
        {copy.viewOriginal}
      </Link>
    </p>
  );
}

/** Pick, replace, or remove the user's own image. A file that cannot be used leaves the previous image. */
function CustomImageField({ language }: { language: Language }) {
  const copy = wallpaperMessages[language];
  const image = useStorageValue(customImageStorage, () => null);
  const input = useRef<HTMLInputElement>(null);
  const [error, setError] = useState<CustomImageError | null>(null);
  const [saving, setSaving] = useState(false);

  async function handleFile(file: File) {
    setSaving(true);
    setError(await saveCustomImage(file));
    setSaving(false);
  }

  return (
    <Field>
      <FieldDescription id="wallpaper-custom-description">{copy.customDescription}</FieldDescription>
      <input
        ref={input}
        type="file"
        accept="image/*"
        aria-label={copy.chooseImage}
        hidden
        onChange={(event) => {
          const file = event.currentTarget.files?.[0];
          // Cleared, so picking the same file again is noticed.
          event.currentTarget.value = "";
          if (file) void handleFile(file);
        }}
      />
      <div {...stylex.props(styles.actions)}>
        <Button
          type="button"
          variant="outline"
          size="sm"
          disabled={saving}
          aria-describedby="wallpaper-custom-description"
          onClick={() => input.current?.click()}
        >
          <ImageIcon aria-hidden="true" />
          {copy.chooseImage}
        </Button>
        {image ? (
          <Button
            type="button"
            variant="ghost"
            size="sm"
            disabled={saving}
            onClick={() => {
              setError(null);
              void removeCustomImage().catch(notifyError);
            }}
          >
            <TrashIcon aria-hidden="true" />
            {copy.removeImage}
          </Button>
        ) : null}
      </div>
      {error ? (
        <FieldError match={true} role="alert">
          {copy[error]}
        </FieldError>
      ) : null}
    </Field>
  );
}
