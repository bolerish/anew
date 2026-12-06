import { colorVars, sizeVars, spacingVars, typo } from "@bolerish/tokens/semantic.stylex";
import { Button } from "@bolerish/ui/button";
import { Field, FieldError } from "@bolerish/ui/field";
import { Input } from "@bolerish/ui/input";
import { Select, SelectList, SelectPopup, SelectTrigger, SelectValue, SelectItem } from "@bolerish/ui/select";
import { GlobeIcon } from "@phosphor-icons/react";
import * as stylex from "@stylexjs/stylex";
import { useId, useState } from "react";
import { useLanguage } from "~shared/lib/preferences";

import type { FeedGroup } from "../lib/sources";
import { useAddFeed } from "../model/useAddFeed";
import { InlineEditor } from "./InlineEditor";
import { problemMessage, useFolderLabel } from "./messages";

const styles = stylex.create({
  icon: { width: sizeVars.iconMd, height: sizeVars.iconMd },
  input: { minWidth: 0, width: "100%", flexGrow: 1 },
  candidates: {
    display: "grid",
    gap: spacingVars.space1,
    paddingInline: spacingVars.space2,
    marginBottom: spacingVars.space2,
  },
  candidate: { display: "flex", alignItems: "center", gap: spacingVars.space2, minWidth: 0 },
  candidateUrl: {
    flex: 1,
    minWidth: 0,
    overflow: "hidden",
    textOverflow: "ellipsis",
    whiteSpace: "nowrap",
    color: colorVars.fgSecondary,
    fontSize: typo.fontSizeSm,
  },
  note: { color: colorVars.fgSecondary, fontSize: typo.fontSizeSm },
});

/** Inline field that saves an RSS as a bookmark in one of the chosen folders, like adding a bookmark. */
export function AddFeedForm({ folders, onClose }: { folders: readonly FeedGroup[]; onClose: () => void }) {
  const copy = useLanguage().feed;
  const folderLabel = useFolderLabel();
  const [value, setValue] = useState("");
  const [folderId, setFolderId] = useState(folders[0]?.id ?? "");
  const errorId = useId();
  const add = useAddFeed();
  const busy = add.state.status === "checking";
  const failed = add.state.status === "failed";
  const targetFolder = folders.some((folder) => folder.id === folderId) ? folderId : (folders[0]?.id ?? "");

  return (
    <>
      <InlineEditor
        busy={busy}
        icon={<GlobeIcon {...stylex.props(styles.icon)} />}
        canSave={value.trim().length > 0 && targetFolder !== ""}
        invalid={failed}
        onCancel={onClose}
        onSubmit={(event) => add.submit(event, value, targetFolder, onClose)}
      >
        {(firstInput) => (
          <>
            <Field invalid={failed}>
              <Input
                variant="inline"
                ref={firstInput}
                aria-label={copy.urlLabel}
                aria-describedby={failed ? errorId : undefined}
                aria-invalid={failed}
                placeholder={copy.urlPlaceholder}
                inputMode="url"
                autoComplete="off"
                spellCheck={false}
                xstyle={styles.input}
                value={value}
                onChange={(event) => {
                  setValue(event.target.value);
                  if (add.state.status !== "idle") add.reset();
                }}
              />
              {add.state.status === "failed" ? (
                <FieldError match={true} id={errorId} role="alert">
                  {problemMessage(copy, add.state.problem)}
                </FieldError>
              ) : null}
            </Field>
            {folders.length > 1 ? (
              <Select
                value={targetFolder}
                onValueChange={(value) => {
                  if (value) setFolderId(value);
                }}
              >
                <SelectTrigger aria-label={copy.addTo}>
                  <SelectValue>
                    {(value) => {
                      const chosen = folders.find((folder) => folder.id === value);
                      return chosen ? folderLabel(chosen.id, chosen.title) : "";
                    }}
                  </SelectValue>
                </SelectTrigger>
                <SelectPopup>
                  <SelectList>
                    {folders.map((folder) => (
                      <SelectItem key={folder.id} value={folder.id}>
                        {folderLabel(folder.id, folder.title)}
                      </SelectItem>
                    ))}
                  </SelectList>
                </SelectPopup>
              </Select>
            ) : null}
          </>
        )}
      </InlineEditor>
      {busy ? <output {...stylex.props(styles.note)}>{copy.checking}</output> : null}
      {add.state.status === "choose" ? (
        <div {...stylex.props(styles.candidates)}>
          <span {...stylex.props(styles.note)}>{copy.foundFeeds}</span>
          {add.state.candidates.map((candidate) => (
            <div key={candidate} {...stylex.props(styles.candidate)}>
              <span {...stylex.props(styles.candidateUrl)}>{candidate}</span>
              <Button size="sm" variant="outline" onClick={() => add.chooseCandidate(candidate, targetFolder, onClose)}>
                {copy.allowAndAdd}
              </Button>
            </div>
          ))}
        </div>
      ) : null}
    </>
  );
}
