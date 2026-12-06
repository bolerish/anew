import { sizeVars, spacingVars } from "@bolerish/tokens/semantic.stylex";
import { Button } from "@bolerish/ui/button";
import {
  DropdownMenu,
  DropdownMenuTrigger,
  DropdownMenuContent,
  DropdownMenuRadioGroup,
} from "@bolerish/ui/dropdown-menu";
import { InputGroupButton } from "@bolerish/ui/input-group";
import { CaretDownIcon, GlobeIcon } from "@phosphor-icons/react";
import * as stylex from "@stylexjs/stylex";
import { useLanguage, usePreferences, updatePreference } from "~shared/lib/preferences";
import { MenuRadioItem } from "~shared/ui/menu/CheckItems";

const styles = stylex.create({
  trigger: { width: "100%" },
  label: { display: "inline-flex", alignItems: "center", gap: spacingVars.space2 },
  // The engine's logo takes the place the design system keeps free at the start of a menu item.
  menuLogo: {
    position: "absolute",
    insetInlineStart: spacingVars.space2,
    display: "flex",
    alignItems: "center",
    width: sizeVars.iconMd,
    height: sizeVars.iconMd,
  },
  logo: { width: sizeVars.iconMd, height: sizeVars.iconMd, objectFit: "contain", flexShrink: 0 },
});

/** The search engine picker: a full button in the settings, or a small logo or letter inside the search field. */
export function EngineSelect({ compact = false }: { compact?: boolean }) {
  const labels = useLanguage().settings;
  const { engine, engineDisplay } = usePreferences();
  const options = {
    google: "Google",
    bing: "Bing",
    duckduckgo: "DuckDuckGo",
    brave: "Brave",
  };
  if (compact && engineDisplay === "none") return null;
  return (
    <DropdownMenu>
      <DropdownMenuTrigger
        render={
          compact ? (
            <InputGroupButton
              variant="ghost"
              size="icon"
              style={{ height: sizeVars.controlSm, width: sizeVars.controlSm }}
              aria-label={`${labels.searchEngine}: ${options[engine]}`}
            >
              <span aria-hidden="true">
                {engineDisplay === "letter" ? options[engine][0] : <EngineLogo engine={engine} />}
              </span>
            </InputGroupButton>
          ) : (
            <Button
              variant="outline"
              align="space-between"
              xstyle={styles.trigger}
              aria-label={`${labels.searchEngine}: ${options[engine]}`}
            >
              <span {...stylex.props(styles.label)}>
                <EngineLogo engine={engine} />
                {options[engine]}
              </span>
              <CaretDownIcon aria-hidden="true" />
            </Button>
          )
        }
      />
      <DropdownMenuContent>
        <DropdownMenuRadioGroup
          value={engine}
          onValueChange={(value) => {
            if (value === "google" || value === "bing" || value === "duckduckgo" || value === "brave")
              void updatePreference("engine", value);
          }}
        >
          {Object.entries(options).map(([value, label]) => (
            <MenuRadioItem key={value} value={value}>
              <span aria-hidden="true" {...stylex.props(styles.menuLogo)}>
                <EngineLogo engine={value} />
              </span>
              {label}
            </MenuRadioItem>
          ))}
        </DropdownMenuRadioGroup>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}

const engineLogos: Record<string, string> = {
  google: "/search-engines/google.png",
  bing: "/search-engines/bing.ico",
  duckduckgo: "/search-engines/duckduckgo.ico",
  brave: "/search-engines/brave.png",
};
export function EngineLogo({ engine }: { engine: string }) {
  return engineLogos[engine] ? (
    <img src={engineLogos[engine]} alt="" {...stylex.props(styles.logo)} />
  ) : (
    <GlobeIcon aria-hidden="true" />
  );
}
