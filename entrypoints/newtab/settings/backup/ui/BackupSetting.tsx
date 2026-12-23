import { colorVars, sizeVars, spacingVars } from "@bolerish/tokens/semantic.stylex";
import { Button } from "@bolerish/ui/button";
import { Field, FieldDescription, FieldGroup, FieldLabel } from "@bolerish/ui/field";
import { toast } from "@bolerish/ui/toast";
import { ArrowSquareOutIcon, DownloadSimpleIcon, UploadSimpleIcon } from "@phosphor-icons/react";
import * as stylex from "@stylexjs/stylex";
import { useRef, type ChangeEvent } from "react";
import { getMessages } from "~shared/i18n";
import { notifyError } from "~shared/lib/notify-error";
import { preferenceStorage, sanitizePreferences, useLanguage } from "~shared/lib/preferences";

import { browser } from "#imports";

import { exportSettings, importSettings, type ImportResult } from "../model/backup";

const styles = stylex.create({
  actions: { display: "grid", gap: spacingVars.space2 },
  bookmarks: {
    marginBlockStart: spacingVars.space2,
    paddingBlockStart: spacingVars.space4,
    borderBlockStartWidth: sizeVars.stroke,
    borderBlockStartStyle: "solid",
    borderBlockStartColor: colorVars.strokeDefault,
  },
  openBookmarks: { alignSelf: "flex-start" },
  fileInput: { display: "none" },
});

/** Firefox has no address for its bookmark library, so only Chrome gets a button to open it. */
const isChrome = Boolean(import.meta.env.CHROME);

async function openBookmarkManager() {
  try {
    await browser.tabs.create({ url: "chrome://bookmarks" });
  } catch (error) {
    await notifyError(error);
  }
}

/** Save the settings to a file, or load them from one made by Anew. */
export function BackupSetting() {
  const labels = useLanguage().settings;
  const fileInput = useRef<HTMLInputElement>(null);

  async function saveFile() {
    try {
      const url = URL.createObjectURL(new Blob([await exportSettings()], { type: "application/json" }));
      const link = document.createElement("a");
      link.href = url;
      link.download = `anew-settings-${new Date().toISOString().slice(0, 10)}.json`;
      link.click();
      URL.revokeObjectURL(url);
    } catch (error) {
      await notifyError(error);
    }
  }

  async function loadFile(event: ChangeEvent<HTMLInputElement>) {
    const file = event.currentTarget.files?.[0];
    // Cleared so choosing the same file again still fires a change.
    event.currentTarget.value = "";
    if (!file) return;
    try {
      const result = await importSettings(await file.text());
      // The file may have changed the language, so the message follows the language that is saved now.
      const copy = getMessages(sanitizePreferences(await preferenceStorage.getValue()).language).settings;
      const messages: Record<ImportResult, string> = {
        imported: copy.backupImported,
        partial: copy.backupImportedPartly,
        invalid: copy.backupInvalid,
        newer: copy.backupNewer,
        empty: copy.backupEmpty,
      };
      toast.add({
        id: "settings-import",
        type: result === "imported" || result === "partial" ? undefined : "error",
        title: messages[result],
      });
    } catch (error) {
      await notifyError(error);
    }
  }

  return (
    <FieldGroup>
      <Field>
        <FieldDescription id="backup-description">{labels.backupDescription}</FieldDescription>
        <div {...stylex.props(styles.actions)}>
          <Button type="button" variant="outline" onClick={() => void saveFile()}>
            <DownloadSimpleIcon aria-hidden="true" />
            {labels.backupExport}
          </Button>
          <Button type="button" variant="outline" onClick={() => fileInput.current?.click()}>
            <UploadSimpleIcon aria-hidden="true" />
            {labels.backupImport}
          </Button>
          <input
            ref={fileInput}
            type="file"
            accept="application/json,.json"
            aria-label={labels.backupImport}
            tabIndex={-1}
            onChange={(event) => void loadFile(event)}
            {...stylex.props(styles.fileInput)}
          />
        </div>
      </Field>
      <Field xstyle={styles.bookmarks}>
        <FieldLabel>{labels.backupBookmarks}</FieldLabel>
        <FieldDescription>{isChrome ? labels.backupBookmarksChrome : labels.backupBookmarksFirefox}</FieldDescription>
        {isChrome && (
          <Button
            type="button"
            variant="outline"
            size="sm"
            xstyle={styles.openBookmarks}
            onClick={() => void openBookmarkManager()}
          >
            <ArrowSquareOutIcon aria-hidden="true" />
            {labels.backupOpenBookmarks}
          </Button>
        )}
      </Field>
    </FieldGroup>
  );
}
