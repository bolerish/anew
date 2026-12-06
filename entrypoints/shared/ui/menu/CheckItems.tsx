import { sizeVars } from "@bolerish/tokens/semantic.stylex";
import { DropdownMenuCheckboxItem, DropdownMenuRadioItem } from "@bolerish/ui/dropdown-menu";
import { CheckIcon } from "@phosphor-icons/react";
import * as stylex from "@stylexjs/stylex";
import type { ComponentProps } from "react";

const styles = stylex.create({
  check: { marginInlineStart: "auto", flexShrink: 0, width: sizeVars.iconMd, height: sizeVars.iconMd },
  hidden: { visibility: "hidden" },
});

// The design system puts its indicator (a dot, or a check) at the start of the item. These replace it through
// its public render API with a check at the end, and keep its styles, handlers, ref and accessibility attributes.
// Every menu that picks one of several values or toggles one shows its choice this way.

/** A menu item that picks one of several values, shown with a check at the end when it is the chosen one. */
export function MenuRadioItem({ children, ...props }: Omit<ComponentProps<typeof DropdownMenuRadioItem>, "render">) {
  return (
    <DropdownMenuRadioItem
      {...props}
      render={(itemProps, { checked }) => (
        <div {...itemProps}>
          {children}
          <CheckIcon aria-hidden="true" {...stylex.props(styles.check, !checked && styles.hidden)} />
        </div>
      )}
    />
  );
}

/** A menu item that switches one option, shown with a check at the end when it is on. */
export function MenuCheckboxItem({
  children,
  ...props
}: Omit<ComponentProps<typeof DropdownMenuCheckboxItem>, "render">) {
  return (
    <DropdownMenuCheckboxItem
      {...props}
      render={(itemProps, { checked }) => (
        <div {...itemProps}>
          {children}
          <CheckIcon aria-hidden="true" {...stylex.props(styles.check, !checked && styles.hidden)} />
        </div>
      )}
    />
  );
}
