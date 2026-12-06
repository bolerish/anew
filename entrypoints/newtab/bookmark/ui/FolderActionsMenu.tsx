import { sizeVars } from "@bolerish/tokens/semantic.stylex";
import { Button } from "@bolerish/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@bolerish/ui/dropdown-menu";
import { DotsThreeIcon, PencilSimpleIcon, TrashSimpleIcon } from "@phosphor-icons/react";
import * as stylex from "@stylexjs/stylex";
import { useLanguage } from "~shared/lib/preferences";

const styles = stylex.create({
  icon: { width: sizeVars.iconLg, height: sizeVars.iconLg },
});

type FolderActionsMenuProps = {
  /** The folder's name, so each menu on a page is told apart. */
  title: string;
  onEdit: () => void;
  onDelete: () => void;
};

/** The "..." menu of a folder in a list: edit its name or delete it, as in the folder options of a section. */
export function FolderActionsMenu({ title, onEdit, onDelete }: FolderActionsMenuProps) {
  const copy = useLanguage();
  return (
    <DropdownMenu>
      <DropdownMenuTrigger
        render={
          <Button
            variant="ghost"
            size="icon"
            style={{ height: sizeVars.controlSm, width: sizeVars.controlSm }}
            aria-label={`${title} ${copy.settings.folderOptions}`}
          >
            <DotsThreeIcon weight="bold" aria-hidden="true" {...stylex.props(styles.icon)} />
          </Button>
        }
      />
      <DropdownMenuContent>
        <DropdownMenuItem onClick={onEdit}>
          <PencilSimpleIcon aria-hidden="true" />
          {copy.bookmark.edit}
        </DropdownMenuItem>
        <DropdownMenuSeparator />
        <DropdownMenuItem onClick={onDelete}>
          <TrashSimpleIcon aria-hidden="true" />
          {copy.bookmark.removeFolder}
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
