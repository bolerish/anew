import { sizeVars } from "@bolerish/tokens/semantic.stylex";
import { Field, FieldError } from "@bolerish/ui/field";
import { Input } from "@bolerish/ui/input";
import { FolderSimpleIcon } from "@phosphor-icons/react";
import * as stylex from "@stylexjs/stylex";
import { useId, useRef, useState, type FormEvent } from "react";
import { createFolder } from "~newtab/bookmark/api/create";
import { useLanguage } from "~shared/lib/preferences";

import { InlineEditor } from "./InlineEditor";

const styles = stylex.create({
  icon: { width: sizeVars.iconMd, height: sizeVars.iconMd },
  input: { minWidth: 0, width: "100%", flexGrow: 1 },
});

type AddFolderFormProps = {
  /** The bookmark folder the new folder is created in. */
  parentId: string;
  onClose: () => void;
  /** Called with the new folder's id once it is saved, before the form closes. */
  onCreated?: (folderId: string) => Promise<void> | void;
};

/** The underline editor for a folder name, like the one the bookmark page opens for a new folder. */
export function AddFolderForm({ parentId, onClose, onCreated }: AddFolderFormProps) {
  const copy = useLanguage();
  const [title, setTitle] = useState("");
  const [failed, setFailed] = useState(false);
  const [busy, setBusy] = useState(false);
  const saving = useRef(false);
  const errorId = useId();

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (saving.current || !title.trim()) return;
    saving.current = true;
    setBusy(true);
    setFailed(false);
    try {
      const id = await createFolder({ parentId, title: title.trim() });
      await onCreated?.(id);
      onClose();
    } catch (error) {
      console.error("[feed] Could not add the folder", error);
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
            placeholder={copy.bookmark.folderName}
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
