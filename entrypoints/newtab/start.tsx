/** Everything the new tab needs to run. `main.tsx` loads it after the page has painted. */
import "@bolerish/ui/global.css";
import "~shared/styles/global.css";
import { IconContext } from "@phosphor-icons/react";
import React from "react";
import ReactDOM from "react-dom/client";
import { loadInitialPreferences } from "~shared/lib/preferences";

import { initializeTheme } from "../shared/lib/theme";
import App from "./App";
import { loadInitialCollapsedFolders } from "./bookmark/model/expansion";
import { loadInitialBookmarkLocation } from "./bookmark/model/useLocation";
import { loadInitialBookmarkTree } from "./bookmark/model/useTree";
import { getInitialView, loadInitialFeedData, loadInitialSources, loadInitialView } from "./feed";
import { loadInitialAppearanceSettings } from "./settings/appearance";
import { loadInitialBookmarkSettings } from "./settings/bookmark/model/settings";
import { loadInitialDateSettings, loadInitialTimeSettings } from "./settings/format";
import { loadInitialShortcutSettings } from "./settings/shortcut";
import { loadInitialWeather } from "./weather/model/weather";

const iconDefaults = { size: "1em", style: { fontSize: "calc(1em / var(--mds-content-scale, 1))" } };

async function main() {
  // Saved posts load alongside everything else; the page waits for them only when it opens on RSS.
  const feedData = loadInitialFeedData();
  await Promise.allSettled([
    initializeTheme(),
    loadInitialBookmarkTree(),
    loadInitialBookmarkLocation(),
    loadInitialPreferences(),
    loadInitialBookmarkSettings(),
    loadInitialCollapsedFolders(),
    loadInitialAppearanceSettings(),
    loadInitialDateSettings(),
    loadInitialTimeSettings(),
    loadInitialShortcutSettings(),
    loadInitialWeather(),
    loadInitialSources(),
    loadInitialView(),
  ]);
  if (getInitialView() === "feeds") await feedData;
  ReactDOM.createRoot(document.getElementById("root")!).render(
    <React.StrictMode>
      <IconContext.Provider value={iconDefaults}>
        <App />
      </IconContext.Provider>
    </React.StrictMode>,
  );
}
void main();
