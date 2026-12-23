import { sizeVars } from "@bolerish/tokens/semantic.stylex";
import { Button } from "@bolerish/ui/button";
import {
  DropdownMenu,
  DropdownMenuTrigger,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
} from "@bolerish/ui/dropdown-menu";
import { DotsThreeVerticalIcon, DotsThreeIcon, PencilSimpleIcon, TrashSimpleIcon } from "@phosphor-icons/react";
import * as stylex from "@stylexjs/stylex";
import type { MouseEvent } from "react";
import { useLanguage } from "~shared/lib/preferences";

import { tileSizes } from "./tile-sizes.stylex";

const styles = stylex.create({
  menuIcon: { width: sizeVars.iconLg, height: sizeVars.iconLg },
});

type ItemMenuProps = {
  label: string;
  displayMode: "list" | "icons";
  onEdit: (event: MouseEvent<HTMLElement>) => void;
  onDelete: () => void;
};

/** The "..." menu of a bookmark: edit it or delete it. */
export function ItemMenu({ label, displayMode, onEdit, onDelete }: ItemMenuProps) {
  const UI_LANGUAGE = useLanguage();

  return (
    <DropdownMenu>
      <DropdownMenuTrigger
        render={
          <Button
            variant="ghost"
            size="icon"
            style={
              displayMode === "icons"
                ? { height: tileSizes.action, width: tileSizes.action }
                : { height: sizeVars.controlXs, width: sizeVars.controlXs }
            }
            aria-label={`${label} ${UI_LANGUAGE.settings.actions}`}
          >
            {displayMode === "icons" ? (
              <DotsThreeVerticalIcon weight="bold" aria-hidden="true" {...stylex.props(styles.menuIcon)} />
            ) : (
              <DotsThreeIcon weight="bold" aria-hidden="true" {...stylex.props(styles.menuIcon)} />
            )}
          </Button>
        }
      />
      <DropdownMenuContent>
        <DropdownMenuItem onClick={onEdit}>
          <PencilSimpleIcon aria-hidden="true" />
          {UI_LANGUAGE.bookmark.edit}
        </DropdownMenuItem>
        <DropdownMenuSeparator />
        <DropdownMenuItem onClick={onDelete}>
          <TrashSimpleIcon aria-hidden="true" />
          {UI_LANGUAGE.bookmark.remove}
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
