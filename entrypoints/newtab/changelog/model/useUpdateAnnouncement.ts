import { toast } from "@bolerish/ui/toast";
import { useEffect, useRef, useState } from "react";
import { updatesMessages } from "~shared/i18n/updates";
import { usePreferences } from "~shared/lib/preferences";

import { browser } from "#imports";

/**
 * Claim a version announcement once, with an action opening the local release notes.
 *
 * @returns Whether this open claimed and showed the announcement; undefined until the claim settles.
 */
export function useUpdateAnnouncement(openUpdates: () => void): boolean | undefined {
  const { language } = usePreferences();
  const requested = useRef(false);
  const [announced, setAnnounced] = useState<boolean>();
  useEffect(() => {
    if (requested.current) return;
    requested.current = true;
    const copy = updatesMessages[language];
    void browser.runtime
      .sendMessage({ type: "min:update:claim" })
      .then((version: unknown) => {
        const claimed = typeof version === "string" && version !== "";
        setAnnounced(claimed);
        if (!claimed) return;
        toast.add({
          id: "version-update",
          title: copy.updated,
          description: version,
          actionProps: { children: copy.viewUpdates, onClick: openUpdates },
        });
      })
      .catch((error: unknown) => {
        console.error(error);
        setAnnounced(false);
      });
  }, [language, openUpdates]);
  return announced;
}
