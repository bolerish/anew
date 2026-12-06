import { spacingVars, sizeVars } from "@bolerish/tokens/semantic.stylex";
import { Button } from "@bolerish/ui/button";
import { ButtonGroup } from "@bolerish/ui/button-group";
import { Field, FieldError } from "@bolerish/ui/field";
import { Input } from "@bolerish/ui/input";
import { InputGroup } from "@bolerish/ui/input-group";
import { CheckIcon, XIcon } from "@phosphor-icons/react";
import * as stylex from "@stylexjs/stylex";
import { useEffect, useId, useRef, type SubmitEvent } from "react";
import { stopInteraction } from "~shared/lib/event";
import { useLanguage } from "~shared/lib/preferences";
import { inputFocusStyles } from "~shared/styles/input-focus";

import { deriveItemLabel, type BookmarkItemView } from "../lib/item-view";
import { canNormalizeUrl } from "../lib/url";
import { useBookmarkContext } from "../model/Provider";
import { editorStyles } from "./editor-styles";
import { ItemIcon } from "./ItemIcon";
import { SaveError } from "./SaveError";

const styles = stylex.create({
  icon: { width: sizeVars.iconMd, height: sizeVars.iconMd },
  input: { minWidth: 0, width: "100%", flexGrow: 1 },
  form: {
    width: "100%",
    display: "grid",
    gridTemplateColumns: "minmax(0,1fr) auto",
    gap: spacingVars.space2,
    alignItems: "start",
    paddingInline: spacingVars.space2,
  },
  tileForm: { padding: 0, gridTemplateColumns: "minmax(0,1fr)", textAlign: "center" },
  tileMarkerForm: { gridTemplateColumns: "auto minmax(0,1fr)", textAlign: "start" },
  tileEditIcon: { justifyContent: "center" },
  tileEditActions: { gridColumn: "1 / -1", justifySelf: "center" },
  formWithIcon: { gridTemplateColumns: "auto minmax(0,1fr) auto" },
  editIcon: { display: "flex", alignItems: "center", minHeight: sizeVars.controlMd },
});

type ItemEditorProps = {
  view: BookmarkItemView;
  displayMode: "list" | "icons";
};

/** The inline form that edits the title and the address of the bookmark being edited. */
export function ItemEditor({ view, displayMode }: ItemEditorProps) {
  const UI_LANGUAGE = useLanguage();
  const { editor } = useBookmarkContext();
  const { icon, iconMarker, item, showBookmarkIcon } = view;
  const label = deriveItemLabel(item);
  const titleInputRef = useRef<HTMLInputElement | null>(null);
  const urlErrorId = useId();
  const isUrlValid = canNormalizeUrl(editor.inlineUrl);

  async function handleSubmit(event: SubmitEvent) {
    event.preventDefault();
    await editor.updateCurrentInlineEditor();
  }

  useEffect(() => {
    titleInputRef.current?.focus();
    titleInputRef.current?.select();
  }, []);

  return (
    <InputGroup
      className={stylex.props(inputFocusStyles.underline).className}
      invalid={!isUrlValid}
      xstyle={[editorStyles.group, editorStyles.inputGroup, !isUrlValid && editorStyles.invalid]}
    >
      <form
        {...stylex.props(
          styles.form,
          showBookmarkIcon && styles.formWithIcon,
          displayMode === "icons" && styles.tileForm,
          displayMode === "icons" && iconMarker && styles.tileMarkerForm,
        )}
        data-inline-bookmark-editor=""
        data-bookmark-draft=""
        onSubmit={handleSubmit}
      >
        {showBookmarkIcon ? (
          <div
            {...stylex.props(styles.editIcon, displayMode === "icons" && styles.tileEditIcon)}
            data-bookmark-edit-icon=""
          >
            <ItemIcon
              icon={icon}
              label={label}
              marker={iconMarker}
              size={displayMode === "icons" ? "grid" : "default"}
            />
          </div>
        ) : null}
        <div {...stylex.props(editorStyles.fields)}>
          <Input
            variant="inline"
            aria-label={UI_LANGUAGE.bookmark.title}
            xstyle={styles.input}
            ref={titleInputRef}
            value={editor.inlineTitle}
            onChange={(e) => editor.setInlineTitle(e.target.value)}
          />
          <Field invalid={!isUrlValid}>
            <Input
              variant="inline"
              aria-label={UI_LANGUAGE.bookmark.url}
              aria-describedby={isUrlValid ? undefined : urlErrorId}
              aria-invalid={!isUrlValid}
              xstyle={styles.input}
              title={isUrlValid ? undefined : UI_LANGUAGE.bookmark.invalidUrl}
              value={editor.inlineUrl}
              onChange={(e) => editor.setInlineUrl(e.target.value)}
            />
            {!isUrlValid ? (
              <FieldError match={true} id={urlErrorId} role="alert">
                {UI_LANGUAGE.bookmark.invalidUrl}
              </FieldError>
            ) : null}
          </Field>
        </div>
        <ButtonGroup xstyle={[editorStyles.actions, displayMode === "icons" && styles.tileEditActions]}>
          <Button
            aria-label={UI_LANGUAGE.bookmark.save}
            disabled={!isUrlValid}
            size="icon"
            style={{ height: sizeVars.controlSm, width: sizeVars.controlSm }}
            title={UI_LANGUAGE.bookmark.save}
            variant="ghost"
            onMouseDown={stopInteraction}
            onClick={(e) => {
              stopInteraction(e);
              void editor.updateCurrentInlineEditor();
            }}
          >
            <CheckIcon {...stylex.props(styles.icon)} />
          </Button>
          <Button
            aria-label={UI_LANGUAGE.bookmark.cancel}
            size="icon"
            style={{ height: sizeVars.controlSm, width: sizeVars.controlSm }}
            title={UI_LANGUAGE.bookmark.cancel}
            variant="ghost"
            type="button"
            onMouseDown={stopInteraction}
            onClick={editor.cancelInlineEditor}
          >
            <XIcon {...stylex.props(styles.icon)} />
          </Button>
        </ButtonGroup>
        {editor.hasSaveError ? <SaveError /> : null}
      </form>
    </InputGroup>
  );
}
