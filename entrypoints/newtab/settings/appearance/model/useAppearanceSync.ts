import { useLayoutEffect } from "react";
import { useStorageValue } from "~shared/hooks/useStorageValue";

import { getInitialAppearanceSettings } from "./init";
import { sanitizeAppearanceSettings } from "./sanitize";
import { appearanceStorage } from "./storage";
import type { AppearanceSettings } from "./types";
import { syncAppearanceStyles } from "./update";

/** Read the saved appearance and keep the page root's style variables in step with it. */
export function useAppearanceSync(): AppearanceSettings {
  const settings = sanitizeAppearanceSettings(useStorageValue(appearanceStorage, getInitialAppearanceSettings));
  useLayoutEffect(() => syncAppearanceStyles(settings), [settings]);
  return settings;
}
