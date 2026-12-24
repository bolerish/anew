import { colorVars, sizeVars, spacingVars, typo } from "@bolerish/tokens/semantic.stylex";
import { Button } from "@bolerish/ui/button";
import { ButtonGroup } from "@bolerish/ui/button-group";
import { InputGroup } from "@bolerish/ui/input-group";
import { CheckIcon, XIcon } from "@phosphor-icons/react";
import * as stylex from "@stylexjs/stylex";
import { useEffect, type FormEvent, type ReactNode, type RefObject } from "react";
import { useFormFocus } from "~newtab/bookmark/model/useFormFocus";
import { editorStyles } from "~newtab/bookmark/ui/editor-styles";
import { stopInteraction } from "~shared/lib/event";
import { useLanguage } from "~shared/lib/preferences";
import { inputFocusStyles } from "~shared/styles/input-focus";

const styles = stylex.create({
  icon: { width: sizeVars.iconMd, height: sizeVars.iconMd },
  form: {
    width: "100%",
    display: "grid",
    gridTemplateColumns: "minmax(0,1fr) auto",
    alignItems: "start",
    gap: spacingVars.space2,
    paddingInline: spacingVars.space2,
    fontFamily: typo.fontFamilyBody,
  },
  withIcon: { gridTemplateColumns: "auto minmax(0,1fr) auto" },
  iconSlot: {
    display: "flex",
    alignItems: "center",
    justifyContent: "center",
    width: sizeVars.iconLg,
    height: sizeVars.controlMd,
    color: colorVars.fgSecondary,
  },
});

type InlineEditorProps = {
  busy?: boolean;
  canSave: boolean;
  invalid?: boolean;
  /** Leading icon, in the same slot the bookmark editors use. */
  icon?: ReactNode;
  onCancel: () => void;
  onSubmit: (event: FormEvent<HTMLFormElement>) => void;
  /** Receives the ref that gets focus when the editor opens. */
  children: (firstInput: RefObject<HTMLInputElement | null>) => ReactNode;
};

/** The underline editor the bookmark page uses: fields on the left, save and cancel on the right. */
export function InlineEditor({ busy, canSave, icon, invalid, onCancel, onSubmit, children }: InlineEditorProps) {
  const copy = useLanguage().feed;
  const focus = useFormFocus({ isOpen: true, onClose: onCancel });

  useEffect(() => {
    const form = focus.formRef.current;
    function handleKeyDown(event: KeyboardEvent) {
      if (event.key !== "Escape") return;
      stopInteraction(event);
      onCancel();
    }
    form?.addEventListener("keydown", handleKeyDown);
    return () => form?.removeEventListener("keydown", handleKeyDown);
  }, [focus.formRef, onCancel]);

  return (
    <InputGroup
      data-field="underline"
      className={stylex.props(inputFocusStyles.underline).className}
      invalid={invalid}
      xstyle={[editorStyles.group, editorStyles.inputGroup, invalid && editorStyles.invalid]}
    >
      <form
        {...stylex.props(styles.form, Boolean(icon) && styles.withIcon)}
        ref={focus.formRef}
        data-feed-draft=""
        aria-busy={busy}
        onSubmit={onSubmit}
      >
        {icon ? (
          <div aria-hidden="true" {...stylex.props(styles.iconSlot)}>
            {icon}
          </div>
        ) : null}
        <div {...stylex.props(editorStyles.fields)}>{children(focus.inputRef)}</div>
        <ButtonGroup xstyle={editorStyles.actions}>
          <Button
            aria-label={copy.save}
            disabled={!canSave || busy}
            size="icon"
            style={{ height: sizeVars.controlSm, width: sizeVars.controlSm }}
            title={copy.save}
            type="submit"
            variant="ghost"
          >
            <CheckIcon {...stylex.props(styles.icon)} />
          </Button>
          <Button
            aria-label={copy.cancel}
            size="icon"
            style={{ height: sizeVars.controlSm, width: sizeVars.controlSm }}
            title={copy.cancel}
            type="button"
            variant="ghost"
            onClick={onCancel}
          >
            <XIcon {...stylex.props(styles.icon)} />
          </Button>
        </ButtonGroup>
      </form>
    </InputGroup>
  );
}
