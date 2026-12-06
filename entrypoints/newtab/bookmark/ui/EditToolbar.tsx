import {
  colorVars,
  spacingVars,
  typo,
  sizeVars,
  motionVars,
  shadowVars,
  radiusVars,
  layerVars,
} from "@bolerish/tokens/semantic.stylex";
import { Banner, BannerDescription } from "@bolerish/ui/banner";
import { Button } from "@bolerish/ui/button";
import { Separator } from "@bolerish/ui/separator";
import { Tooltip, TooltipTrigger, TooltipContent, TooltipProvider } from "@bolerish/ui/tooltip";
import { CheckIcon, XIcon, ArrowLeftIcon, ArrowRightIcon } from "@phosphor-icons/react";
import * as stylex from "@stylexjs/stylex";
import { useLanguage } from "~shared/lib/preferences";

import { undoEditing, redoEditing, type EditSession } from "../model/edit-session";

const editPulse = stylex.keyframes({
  "0%": { opacity: 0, filter: "blur(0.75rem)" },
  "30%": { opacity: 0.8, filter: "blur(0.25rem)" },
  "100%": { opacity: 0, filter: "blur(1rem)" },
});
const styles = stylex.create({
  editFrame: {
    position: "fixed",
    inset: 0,
    pointerEvents: "none",
    zIndex: layerVars.modalBackdrop,
    border: `${sizeVars.stroke} solid transparent`,
    opacity: 0,
    transition: "opacity 160ms ease",
    ':is([data-motion-reduced="true"] *)': { transition: "none", transform: "none" },
  },
  editFrameActive: {
    borderColor: colorVars.fgSecondary,
    borderWidth: spacingVars.space1,
    boxShadow: `inset 0 0 4rem 0.5rem color-mix(in srgb, ${colorVars.fgSecondary} 45%, transparent)`,
    animationName: editPulse,
    animationDuration: "1000ms",
    animationTimingFunction: motionVars.easingStandard,
    animationFillMode: "both",
    ':is([data-motion-reduced="true"] *)': { animationName: "none", opacity: 0 },
  },
  editMessage: { color: colorVars.fgSecondary, fontSize: typo.fontSizeXs, maxWidth: "6rem" },
  editMenubar: {
    transform: "translateY(12px)",
    position: "fixed",
    bottom: `max(5dvh, ${spacingVars.space6})`,
    left: "50%",
    translate: "-50% 0",
    zIndex: layerVars.popup,
    width: "max-content",
    maxWidth: `calc(100vw - ${spacingVars.space4} * 2)`,
    padding: spacingVars.space1,
    backgroundColor: colorVars.bgRaised,
    borderWidth: sizeVars.stroke,
    borderStyle: "solid",
    borderColor: colorVars.strokeDefault,
    borderRadius: radiusVars.full,
    boxShadow: shadowVars.floating,
    fontSize: typo.fontSizeXs,
    display: "flex",
    alignItems: "center",
    gap: spacingVars.space2,
    opacity: 0,
    visibility: "hidden",
    pointerEvents: "none",
    transitionProperty: "opacity, transform, visibility",
    transitionDuration: motionVars.durationSlow,
    transitionTimingFunction: motionVars.easingStandard,
    ':is([data-motion-reduced="true"] *)': { transition: "none", transform: "none" },
  },
  editMenubarDivider: { alignSelf: "center", height: sizeVars.iconMd, minHeight: 0 },
  editMenubarOpen: { transform: "translateY(0)", opacity: 1, visibility: "visible", pointerEvents: "auto" },
  editMenubarGroup: { display: "flex", alignItems: "center", gap: spacingVars.space1 },
  editMenubarMessage: {
    position: "absolute",
    bottom: "calc(100% + 8px)",
    left: 0,
    right: 0,
    backgroundColor: colorVars.bgRaised,
    borderColor: colorVars.strokeDefault,
    borderStyle: "solid",
    borderWidth: sizeVars.stroke,
    boxShadow: shadowVars.floating,
  },
});

/** The border that pulses around the whole page when editing starts. */
export function EditFrame({ active }: { active: boolean }) {
  return <div aria-hidden="true" {...stylex.props(styles.editFrame, active && styles.editFrameActive)} />;
}

/** The floating bar of undo, redo, save, and cancel, shown while bookmarks are being edited. */
export function EditToolbar({
  session,
  hasDraft,
  editMessage,
  finishEditing,
  discardEditing,
}: {
  session: EditSession;
  /** True while an add or rename form is open, which blocks the toolbar until it is finished. */
  hasDraft: boolean;
  editMessage: string;
  finishEditing: () => Promise<void>;
  discardEditing: () => void;
}) {
  const UI_LANGUAGE = useLanguage();
  const isEditMode = session.active;
  const isToolbarBlocked = session.busy || hasDraft;
  const hasChangesToSave = session.canUndo || session.failed;

  return (
    <div
      role="toolbar"
      aria-label={UI_LANGUAGE.bookmark.editMode}
      data-edit-toolbar=""
      inert={!isEditMode}
      {...stylex.props(styles.editMenubar, isEditMode && styles.editMenubarOpen)}
    >
      <output {...stylex.props(styles.editMessage)}>
        {hasChangesToSave || hasDraft ? UI_LANGUAGE.bookmark.unsavedChanges : UI_LANGUAGE.bookmark.noChanges}
      </output>
      <Separator orientation="vertical" xstyle={styles.editMenubarDivider} />
      <TooltipProvider>
        <div {...stylex.props(styles.editMenubarGroup)}>
          <Tooltip>
            <TooltipTrigger
              render={
                <Button
                  size="icon"
                  style={{ height: sizeVars.controlSm, width: sizeVars.controlSm }}
                  shape="circle"
                  variant="ghost"
                  aria-label={UI_LANGUAGE.bookmark.undo}
                  disabled={!session.canUndo || isToolbarBlocked}
                  onClick={undoEditing}
                >
                  <ArrowLeftIcon aria-hidden="true" />
                </Button>
              }
            />
            <TooltipContent>{UI_LANGUAGE.bookmark.undo}</TooltipContent>
          </Tooltip>
          <Tooltip>
            <TooltipTrigger
              render={
                <Button
                  size="icon"
                  style={{ height: sizeVars.controlSm, width: sizeVars.controlSm }}
                  shape="circle"
                  variant="ghost"
                  aria-label={UI_LANGUAGE.bookmark.redo}
                  disabled={!session.canRedo || isToolbarBlocked}
                  onClick={redoEditing}
                >
                  <ArrowRightIcon aria-hidden="true" />
                </Button>
              }
            />
            <TooltipContent>{UI_LANGUAGE.bookmark.redo}</TooltipContent>
          </Tooltip>
        </div>
        <Separator orientation="vertical" xstyle={styles.editMenubarDivider} />
        <div {...stylex.props(styles.editMenubarGroup)}>
          <Tooltip>
            <TooltipTrigger
              render={
                <Button
                  size="icon"
                  style={{ height: sizeVars.controlSm, width: sizeVars.controlSm }}
                  shape="circle"
                  variant="ghost"
                  aria-label={UI_LANGUAGE.bookmark.save}
                  disabled={isToolbarBlocked || !hasChangesToSave}
                  onClick={() => void finishEditing()}
                >
                  <CheckIcon aria-hidden="true" />
                </Button>
              }
            />
            <TooltipContent>{UI_LANGUAGE.bookmark.save}</TooltipContent>
          </Tooltip>
          <Tooltip>
            <TooltipTrigger
              render={
                <Button
                  size="icon"
                  style={{ height: sizeVars.controlSm, width: sizeVars.controlSm }}
                  shape="circle"
                  variant="ghost"
                  aria-label={UI_LANGUAGE.bookmark.cancel}
                  disabled={session.busy || session.failed}
                  onClick={discardEditing}
                >
                  <XIcon aria-hidden="true" />
                </Button>
              }
            />
            <TooltipContent>{UI_LANGUAGE.bookmark.cancel}</TooltipContent>
          </Tooltip>
        </div>
      </TooltipProvider>
      {editMessage ? (
        <Banner announce="assertive" size="sm" xstyle={styles.editMenubarMessage}>
          <BannerDescription>{editMessage}</BannerDescription>
        </Banner>
      ) : null}
    </div>
  );
}
