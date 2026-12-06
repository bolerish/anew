import type { getMessages } from "~shared/i18n";
import { useLanguage } from "~shared/lib/preferences";

import type { FeedError } from "../model/types";
import type { AddFeedProblem } from "../model/useAddFeed";

type FeedCopy = ReturnType<typeof getMessages>["feed"];

export function problemMessage(copy: FeedCopy, problem: AddFeedProblem): string {
  return {
    invalidUrl: copy.invalidUrl,
    accessDenied: copy.accessDenied,
    notAFeed: copy.notAFeed,
    unreachable: copy.unreachable,
    tooLarge: copy.tooLarge,
    duplicate: copy.duplicate,
  }[problem];
}

export function errorMessage(copy: FeedCopy, error: FeedError): string {
  return {
    permission: copy.errorPermission,
    network: copy.errorNetwork,
    parse: copy.errorParse,
    tooLarge: copy.errorTooLarge,
  }[error];
}

/** Browser root folders read in the reader's language, like the bookmark page's location picker. */
export function useFolderLabel() {
  const copy = useLanguage().bookmark;
  const roots: Record<string, string> = {
    "1": copy.bookmarksBar,
    "2": copy.otherBookmarks,
    "3": copy.mobileBookmarks,
  };
  return (id: string, title: string) => roots[id] ?? (title || copy.rootTitle);
}
