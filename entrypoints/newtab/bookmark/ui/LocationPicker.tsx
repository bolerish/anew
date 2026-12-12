import { sizeVars, spacingVars } from "@bolerish/tokens/semantic.stylex";
import {
  Select,
  SelectPopup,
  SelectGroup,
  SelectItem,
  SelectList,
  SelectLabel,
  SelectTrigger,
  SelectValue,
} from "@bolerish/ui/select";
import * as stylex from "@stylexjs/stylex";
import { useLanguage } from "~shared/lib/preferences";
import { searchBorderStyles } from "~shared/styles/input-focus";

import type { BookmarkLocation } from "../model/types";

const styles = stylex.create({
  trigger: { width: "10rem", maxWidth: "100%" },
  // A folder inside a folder steps in by the width of the check mark and its gap, so its check mark
  // would sit under the name of the folder above it.
  indent: (depth: number) => ({
    paddingInlineStart: `calc((${sizeVars.iconLg} + ${spacingVars.space1}) * ${depth})`,
  }),
});

type LocationPickerProps = {
  xstyle?: import("@bolerish/ui/button").ButtonProps["xstyle"];
  ariaLabel?: string;
  locations: readonly BookmarkLocation[];
  onLocationChange: (locationId: string) => void;
  selectedLocationId: string | null;
};

export function LocationPicker({
  xstyle,
  ariaLabel,
  locations: sourceLocations,
  onLocationChange,
  selectedLocationId,
}: LocationPickerProps) {
  const UI_LANGUAGE = useLanguage();
  const rootTitles: Record<string, string> = {
    "1": UI_LANGUAGE.bookmark.bookmarksBar,
    "2": UI_LANGUAGE.bookmark.otherBookmarks,
    "3": UI_LANGUAGE.bookmark.mobileBookmarks,
  };
  const titles = new Map(
    sourceLocations
      .filter((location) => location.depth === 0)
      .map((location) => [location.rootTitle, rootTitles[location.id] ?? location.rootTitle]),
  );
  const locations = sourceLocations.map((location) => ({
    ...location,
    rootTitle: titles.get(location.rootTitle) ?? location.rootTitle,
  }));
  if (locations.length <= 1) {
    return null;
  }

  return (
    <Select
      value={selectedLocationId}
      onValueChange={(value) => {
        if (value) onLocationChange(value);
      }}
    >
      <SelectTrigger
        aria-label={ariaLabel ?? UI_LANGUAGE.bookmark.source}
        xstyle={[styles.trigger, xstyle]}
        // The border color of the search field beside it.
        className={stylex.props(searchBorderStyles.box).className}
      >
        <SelectValue>{(value) => getSelectedLocationTitle(locations, value, UI_LANGUAGE.settings.all)}</SelectValue>
      </SelectTrigger>
      <SelectPopup>
        <SelectList>
          {[...Map.groupBy(locations, (location) => location.rootTitle)].map(([title, group]) => (
            <SelectGroup key={title}>
              <SelectLabel>{title}</SelectLabel>
              {group.map((location) => (
                <SelectItem key={location.id} value={location.id}>
                  <span {...stylex.props(styles.indent(Math.max(location.depth - 1, 0)))}>
                    {location.depth === 0 ? UI_LANGUAGE.settings.all : location.title}
                  </span>
                </SelectItem>
              ))}
            </SelectGroup>
          ))}
        </SelectList>
      </SelectPopup>
    </Select>
  );
}

/** A root folder reads as "All", matching its entry in the list; other folders keep their own name. */
function getSelectedLocationTitle(
  locations: readonly BookmarkLocation[],
  locationId: string | null,
  allLabel: string,
): string {
  const location = locations.find((location) => location.id === locationId);

  if (!location) {
    return locationId ?? "";
  }

  return location.depth === 0 ? allLabel : location.title;
}
