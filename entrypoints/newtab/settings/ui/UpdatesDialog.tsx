import { colorVars, layerVars } from "@bolerish/tokens/semantic.stylex";
import { Dialog, DialogTitle } from "@bolerish/ui/dialog";
import { Dialog as DialogPrimitive } from "@bolerish/ui/primitives";
import * as stylex from "@stylexjs/stylex";
import { lazy, Suspense } from "react";
import { useLanguage } from "~shared/lib/preferences";

import { settingsStyles } from "./styles";

const UpdatesPage = lazy(() =>
  import("~newtab/changelog/ui/UpdatesPage").then((module) => ({ default: module.UpdatesPage })),
);
const styles = stylex.create({
  reader: {
    display: "flex",
    flexDirection: "column",
    overflow: "hidden",
    outline: "none",
    zIndex: layerVars.modal,
    position: "fixed",
    inset: 0,
    width: "100vw",
    height: "100dvh",
    maxWidth: "none",
    maxHeight: "none",
    borderWidth: 0,
    borderRadius: 0,
    backgroundColor: colorVars.bgSurface,
    padding: 0,
    gap: 0,
    justifyContent: "flex-start",
    transitionProperty: "none",
    ":is([data-starting-style], [data-ending-style])": { opacity: 1, transform: "none" },
  },
});

/** Shows the update history full screen, and loads it only once it opens. */
export function UpdatesDialog({ open, onClose }: { open: boolean; onClose: () => void }) {
  const { settings: labels } = useLanguage();
  return (
    <Dialog
      open={open}
      onOpenChange={(open) => {
        if (!open) onClose();
      }}
    >
      <DialogPrimitive.Portal>
        <DialogPrimitive.Popup {...stylex.props(styles.reader)}>
          <div {...stylex.props(settingsStyles.hiddenTitle)}>
            <DialogTitle>{labels.updates}</DialogTitle>
          </div>
          <Suspense fallback={<output>{labels.updates}</output>}>
            <UpdatesPage onBack={onClose} />
          </Suspense>
        </DialogPrimitive.Popup>
      </DialogPrimitive.Portal>
    </Dialog>
  );
}
