import { loadInitialReadState } from "./model/read";
import { loadInitialFeedCache, loadInitialSources } from "./model/store";

export { loadInitialSources };
/** Saved posts and read marks, loaded early so the RSS page opens with them already in place. */
export function loadInitialFeedData() {
  return Promise.allSettled([loadInitialFeedCache(), loadInitialReadState()]);
}
export { getInitialView, loadInitialView, sanitizeView, saveView, viewStorage, type View } from "./model/view";
export { useViewHistory } from "./model/viewHistory";
export { useViewShortcuts } from "./model/viewShortcuts";
export { FeedPage } from "./ui/FeedPage";
export { ViewNav } from "./ui/ViewNav";
