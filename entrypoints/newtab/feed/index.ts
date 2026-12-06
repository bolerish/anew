import { loadInitialReadState } from "./model/read";
import { loadInitialFeedCache, loadInitialSources } from "./model/store";

export { loadInitialSources };
/** Saved posts and read marks, loaded early so the RSS page opens with them already in place. */
export function loadInitialFeedData() {
  return Promise.allSettled([loadInitialFeedCache(), loadInitialReadState()]);
}
