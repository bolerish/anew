import { spacingVars, sizeVars } from "@bolerish/tokens/semantic.stylex";
import { Button } from "@bolerish/ui/button";
import { ButtonGroup } from "@bolerish/ui/button-group";
import { Field, FieldError } from "@bolerish/ui/field";
import { Input } from "@bolerish/ui/input";
import { InputGroup } from "@bolerish/ui/input-group";
import { CheckIcon, XIcon } from "@phosphor-icons/react";
import * as stylex from "@stylexjs/stylex";
import { useEffect, useId, useRef, useState, type SubmitEvent } from "react";
import { stopInteraction } from "~shared/lib/event";
import { useLanguage } from "~shared/lib/preferences";
import { inputFocusStyles } from "~shared/styles/input-focus";

import { deriveItemLabel, type BookmarkItemView } from "../lib/item-view";
import { canNormalizeUrl } from "../lib/url";
import { useBookmarkInteraction } from "../model/Provider";
import { editorStyles, popoverInputStyle } from "./editor-styles";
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
  formWithIcon: { gridTemplateColumns: "auto minmax(0,1fr) auto" },
  editIcon: { display: "flex", alignItems: "center", minHeight: sizeVars.controlMd },
});

type ItemEditorProps = {
  view: BookmarkItemView;
  /** `popover` is the form alone in a popover, which has its own edge. */
  placement?: "inline" | "popover";
};

/** The inline form that edits the title and the address of the bookmark being edited. */
export function ItemEditor({ view, placement = "inline" }: ItemEditorProps) {
  const isPopover = placement === "popover";
  const inputStyle = isPopover ? popoverInputStyle : undefined;
  const UI_LANGUAGE = useLanguage();
  const { editor } = useBookmarkInteraction();
  const { icon, iconMarker, item, showBookmarkIcon } = view;
  const label = deriveItemLabel(item);
  const titleInputRef = useRef<HTMLInputElement | null>(null);
  const urlErrorId = useId();
  // Closing clears what was typed. A form that fades out keeps showing the last of it, not an empty form with an error.
  const [typed, setTyped] = useState({ title: editor.inlineTitle, url: editor.inlineUrl });
  if (editor.inlineEditingBookmark && (typed.title !== editor.inlineTitle || typed.url !== editor.inlineUrl)) {
    setTyped({ title: editor.inlineTitle, url: editor.inlineUrl });
  }
  const isUrlValid = canNormalizeUrl(typed.url);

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
      data-field={isPopover ? "popover" : "underline"}
      className={isPopover ? undefined : stylex.props(inputFocusStyles.underline).className}
      invalid={!isUrlValid}
      xstyle={[
        editorStyles.group,
        editorStyles.inputGroup,
        isPopover && editorStyles.popoverGroup,
        !isPopover && !isUrlValid && editorStyles.invalid,
      ]}
    >
      <form
        {...stylex.props(styles.form, showBookmarkIcon && styles.formWithIcon)}
        data-inline-bookmark-editor=""
        data-bookmark-draft=""
        onSubmit={handleSubmit}
      >
        {showBookmarkIcon ? (
          <div {...stylex.props(styles.editIcon)}>
            <ItemIcon icon={icon} label={label} marker={iconMarker} />
          </div>
        ) : null}
        <div {...stylex.props(editorStyles.fields)}>
          <Input
            variant="inline"
            aria-label={UI_LANGUAGE.bookmark.title}
            xstyle={styles.input}
            style={inputStyle}
            ref={titleInputRef}
            value={typed.title}
            onChange={(e) => editor.setInlineTitle(e.target.value)}
          />
          <Field invalid={!isUrlValid}>
            <Input
              variant="inline"
              aria-label={UI_LANGUAGE.bookmark.url}
              aria-describedby={isUrlValid ? undefined : urlErrorId}
              aria-invalid={!isUrlValid}
              xstyle={styles.input}
              style={inputStyle}
              title={isUrlValid ? undefined : UI_LANGUAGE.bookmark.invalidUrl}
              value={typed.url}
              onChange={(e) => editor.setInlineUrl(e.target.value)}
            />
            {!isUrlValid ? (
              <FieldError match={true} id={urlErrorId} role="alert">
                {UI_LANGUAGE.bookmark.invalidUrl}
              </FieldError>
            ) : null}
          </Field>
        </div>
        <ButtonGroup xstyle={editorStyles.actions}>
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
