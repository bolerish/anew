import { sizeVars } from "@bolerish/tokens/semantic.stylex";
import { Field, FieldError } from "@bolerish/ui/field";
import { Input } from "@bolerish/ui/input";
import { FolderSimpleIcon } from "@phosphor-icons/react";
import * as stylex from "@stylexjs/stylex";
import { useId, useRef, useState, type FormEvent } from "react";
import { updateTitle } from "~newtab/bookmark/api/update";
import { useLanguage } from "~shared/lib/preferences";

import { InlineEditor } from "./InlineEditor";

const styles = stylex.create({
  icon: { width: sizeVars.iconMd, height: sizeVars.iconMd },
  input: { minWidth: 0, width: "100%", flexGrow: 1 },
});

type RenameFolderFormProps = {
  folder: { id: string; title: string };
  onClose: () => void;
};

/** The underline editor for the name of a folder that is listed, like the one the bookmark page opens for a folder. */
export function RenameFolderForm({ folder, onClose }: RenameFolderFormProps) {
  const copy = useLanguage();
  const [title, setTitle] = useState(folder.title);
  const [failed, setFailed] = useState(false);
  const [busy, setBusy] = useState(false);
  const saving = useRef(false);
  const errorId = useId();

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (saving.current || !title.trim()) return;
    if (title.trim() === folder.title) {
      onClose();
      return;
    }
    saving.current = true;
    setBusy(true);
    setFailed(false);
    try {
      await updateTitle(folder.id, title.trim());
      onClose();
    } catch (error) {
      console.error("[feed] Could not rename the folder", error);
      setFailed(true);
    } finally {
      saving.current = false;
      setBusy(false);
    }
  }

  return (
    <InlineEditor
      busy={busy}
      icon={<FolderSimpleIcon aria-hidden="true" {...stylex.props(styles.icon)} />}
      canSave={title.trim().length > 0}
      invalid={failed}
      onCancel={onClose}
      onSubmit={(event) => void submit(event)}
    >
      {(firstInput) => (
        <Field invalid={failed}>
          <Input
            variant="inline"
            ref={firstInput}
            aria-label={copy.bookmark.folderName}
            aria-describedby={failed ? errorId : undefined}
            aria-invalid={failed}
            autoComplete="off"
            xstyle={styles.input}
            value={title}
            onChange={(event) => {
              setTitle(event.target.value);
              if (failed) setFailed(false);
            }}
          />
          {failed ? (
            <FieldError match={true} id={errorId} role="alert">
              {copy.bookmark.saveError}
            </FieldError>
          ) : null}
        </Field>
      )}
    </InlineEditor>
  );
}
