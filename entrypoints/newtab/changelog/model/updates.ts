import { updatesMessages } from "~shared/i18n/updates";

/** Release metadata stays attached to its translated notes, newest first. */
export function getUpdateEntries(language: keyof typeof updatesMessages) {
  const copy = updatesMessages[language];
  return [
    { version: "1.3.9", date: "2026-12-28", sections: copy.speedSections },
    { version: "1.3.8", date: "2026-12-24", sections: copy.keyboardSections },
    { version: "1.3.7", date: "2026-12-23", sections: copy.gridSections },
    { version: "1.3.6", date: "2026-12-23", sections: copy.backupSections },
    { version: "1.3.5", date: "2026-12-22", sections: copy.tidySections },
    { version: "1.3.4", date: "2026-12-15", sections: copy.cityFixSections },
    { version: "1.3.3", date: "2026-12-13", sections: copy.rowFixSections },
    { version: "1.3.2", date: "2026-12-13", sections: copy.polishSections },
    { version: "1.3.1", date: "2026-12-09", sections: copy.fixSections },
    { version: "1.3.0", date: "2026-12-07", sections: copy.rssSections },
    { version: "1.2.1", date: "2026-11-17", sections: copy.anewSections },
    { version: "1.2.0", date: "2026-09-15", sections: copy.currentSections },
    { version: "1.1.3", date: "2026-08-25", sections: [{ title: copy.releasedTitle, items: copy.releasedItems }] },
  ];
}

/** Determine badges from the installed version and dated releases, newest first. */
export function getUpdateStatus(
  entry: { version: string; date?: string },
  entries: readonly { version: string; date?: string }[],
  currentVersion: string,
) {
  return {
    current: entry.version === currentVersion,
    latest: entry.date !== undefined && entry.version === entries.find((item) => item.date !== undefined)?.version,
  };
}
