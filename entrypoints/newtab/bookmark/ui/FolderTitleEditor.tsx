import { colorVars, spacingVars, sizeVars, typo } from "@bolerish/tokens/semantic.stylex";
import { Button } from "@bolerish/ui/button";
import { ButtonGroup } from "@bolerish/ui/button-group";
import { Input } from "@bolerish/ui/input";
import { CheckIcon, XIcon } from "@phosphor-icons/react";
import * as stylex from "@stylexjs/stylex";
import { useEffect, useRef, type ReactNode, type SubmitEvent } from "react";
import { stopInteraction } from "~shared/lib/event";
import { useLanguage } from "~shared/lib/preferences";

import { useBookmarkInteraction } from "../model/Provider";
import { editorStyles } from "./editor-styles";
import { SaveError } from "./SaveError";

const styles = stylex.create({
  icon: { width: sizeVars.iconMd, height: sizeVars.iconMd },
  input: { minWidth: 0, width: "100%", flexGrow: 1 },
  titleRow: {
    display: "flex",
    minWidth: 0,
    alignItems: "center",
    gap: spacingVars.space2,
    color: colorVars.fgSecondary,
    fontFamily: typo.fontFamilyHeading,
    fontSize: `calc(${typo.fontSizeSm} / var(--mds-content-scale, 1) * var(--mds-heading-scale, 1))`,
    fontWeight: typo.fontWeightRegular,
    lineHeight: typo.lineHeightNormal,
  },
  contents: { display: "contents" },
});

type FolderTitleEditorProps = {
  /** The folder's open and close toggle, kept before the name while it is edited. */
  toggle: ReactNode;
};

/** The inline form that renames the folder being edited, in a section header or in the tree inside a folder. */
export function FolderTitleEditor({ toggle }: FolderTitleEditorProps) {
  const UI_LANGUAGE = useLanguage();
  const { editor } = useBookmarkInteraction();
  const titleInputRef = useRef<HTMLInputElement | null>(null);

  async function handleSubmit(event: SubmitEvent) {
    event.preventDefault();
    await editor.updateCurrentInlineEditor();
  }

  useEffect(() => {
    titleInputRef.current?.focus();
    titleInputRef.current?.select();
  }, []);

  return (
    <form
      {...stylex.props(styles.contents)}
      data-inline-bookmark-editor=""
      data-bookmark-draft=""
      data-field="underline"
      onSubmit={handleSubmit}
    >
      <div {...stylex.props(styles.titleRow)}>
        {toggle}
        <Input
          variant="inline"
          aria-label={UI_LANGUAGE.bookmark.folderName}
          xstyle={styles.input}
          style={{ fontSize: typo.fontSizeSm }}
          ref={titleInputRef}
          value={editor.inlineTitle}
          onChange={(e) => editor.setInlineTitle(e.target.value)}
        />
      </div>
      <ButtonGroup xstyle={editorStyles.actions}>
        <Button
          aria-label={UI_LANGUAGE.bookmark.saveFolder}
          size="icon"
          style={{ height: sizeVars.controlSm, width: sizeVars.controlSm }}
          title={UI_LANGUAGE.bookmark.saveFolder}
          type="button"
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
          type="button"
          variant="ghost"
          onMouseDown={stopInteraction}
          onClick={(e) => {
            stopInteraction(e);
            editor.cancelInlineEditor();
          }}
        >
          <XIcon {...stylex.props(styles.icon)} />
        </Button>
      </ButtonGroup>
      {editor.hasSaveError ? <SaveError /> : null}
    </form>
  );
}
