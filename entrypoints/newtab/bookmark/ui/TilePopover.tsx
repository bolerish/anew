import { spacingVars } from "@bolerish/tokens/semantic.stylex";
import { Popover, PopoverContent, PopoverTrigger } from "@bolerish/ui/popover";
import * as stylex from "@stylexjs/stylex";
import { useRef, type ReactNode } from "react";

export const tilePopoverStyles = stylex.create({
  // The form of a tile floats over the page, so a folder never grows or shifts to make room for it.
  popup: { width: "min(22rem, calc(100vw - 2rem))", padding: spacingVars.space2 },
  // Covers the tile the popover belongs to, so the popover opens under it. It takes no clicks of its own.
  anchor: { position: "absolute", inset: 0, pointerEvents: "none" },
});

type TilePopoverProps = {
  open: boolean;
  onClose: () => void;
  children: ReactNode;
};

/** A form that opens under the tile it belongs to, which is the closest positioned ancestor. */
export function TilePopover({ open, onClose, children }: TilePopoverProps) {
  const anchor = useRef<HTMLElement | null>(null);

  return (
    <Popover
      open={open}
      onOpenChange={(next, details) => {
        if (next) return;
        // A press on the tile itself is for the tile: it opens the form again, so it must not close it first.
        const target = details.event.target;
        if (target instanceof Node && anchor.current?.parentElement?.contains(target)) return;
        onClose();
      }}
    >
      <PopoverTrigger
        render={<span ref={anchor} aria-hidden="true" tabIndex={-1} />}
        nativeButton={false}
        xstyle={tilePopoverStyles.anchor}
      />
      <PopoverContent initialFocus={false} finalFocus={false} xstyle={tilePopoverStyles.popup}>
        {children}
      </PopoverContent>
    </Popover>
  );
}
