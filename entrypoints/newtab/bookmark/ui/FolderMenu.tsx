import { sizeVars } from "@bolerish/tokens/semantic.stylex";
import { Button } from "@bolerish/ui/button";
import {
  DropdownMenu,
  DropdownMenuTrigger,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuGroup,
  DropdownMenuSeparator,
  DropdownMenuRadioGroup,
} from "@bolerish/ui/dropdown-menu";
import {
  GlobeIcon,
  CircleIcon,
  MinusIcon,
  ListIcon,
  SquaresFourIcon,
  DotsThreeIcon,
  PencilSimpleIcon,
  TextAaIcon,
  TrashSimpleIcon,
} from "@phosphor-icons/react";
import * as stylex from "@stylexjs/stylex";
import type { MouseEvent } from "react";
import { notifyError } from "~shared/lib/notify-error";
import { useLanguage } from "~shared/lib/preferences";
import { MenuCheckboxItem, MenuRadioItem } from "~shared/ui/menu/CheckItems";

import { setFolderView, setFolderDisplay } from "../../settings/bookmark/model/settings";
import { deleteFolder as deleteBookmarkFolder } from "../api/update";
import { hasSiteIcons } from "../lib/item-view";
import { isRootBookmarkFolder, type BookmarkFolder } from "../model/types";
import { useFolderDisplay } from "../model/useFolderDisplay";

const styles = stylex.create({
  dotPreview: { transform: "scale(0.25)" },
  menuIcon: { width: sizeVars.iconLg, height: sizeVars.iconLg },
  // In the flow of the item, so the label starts after it; "None" keeps the same room to line up with the rest.
  menuPreview: { flexShrink: 0, width: sizeVars.iconMd, height: sizeVars.iconMd },
});

type FolderMenuProps = {
  folder: BookmarkFolder;
  onEdit: (event: MouseEvent<HTMLElement>) => void;
};

/** The options of a folder section: rename it, its view, its icons, what each bookmark shows, and delete it. */
export function FolderMenu({ folder, onEdit }: FolderMenuProps) {
  const UI_LANGUAGE = useLanguage();
  const { display, view } = useFolderDisplay(folder.id);
  const canModify = !isRootBookmarkFolder(folder);
  // Without site icons, the "original" icons are each bookmark's first letter.
  const siteIcons = hasSiteIcons();

  function deleteFolder() {
    void deleteBookmarkFolder(folder).catch(notifyError);
  }

  return (
    <DropdownMenu>
      <DropdownMenuTrigger
        render={
          <Button
            variant="ghost"
            size="icon"
            style={{ height: sizeVars.controlSm, width: sizeVars.controlSm }}
            aria-label={UI_LANGUAGE.settings.folderOptions}
          >
            <DotsThreeIcon weight="bold" aria-hidden="true" {...stylex.props(styles.menuIcon)} />
          </Button>
        }
      />
      <DropdownMenuContent>
        {canModify ? (
          <>
            <DropdownMenuItem onClick={onEdit}>
              <PencilSimpleIcon aria-hidden="true" />
              {UI_LANGUAGE.bookmark.edit}
            </DropdownMenuItem>
            <DropdownMenuSeparator />
          </>
        ) : null}
        <DropdownMenuRadioGroup
          value={view}
          onValueChange={(value) => {
            if (value === "list" || value === "icons") void setFolderView(folder.id, value);
          }}
        >
          <DropdownMenuLabel>{UI_LANGUAGE.settings.viewOptions}</DropdownMenuLabel>
          <MenuRadioItem value="list">
            <ListIcon aria-hidden="true" {...stylex.props(styles.menuPreview)} />
            {UI_LANGUAGE.settings.listView}
          </MenuRadioItem>
          <MenuRadioItem value="icons" disabled={display.icon !== "original"}>
            <SquaresFourIcon aria-hidden="true" {...stylex.props(styles.menuPreview)} />
            {UI_LANGUAGE.settings.iconView}
          </MenuRadioItem>
        </DropdownMenuRadioGroup>
        <DropdownMenuSeparator />
        <DropdownMenuRadioGroup
          value={display.icon}
          onValueChange={(icon) => {
            if (icon === "original" || icon === "dot" || icon === "dash" || icon === "none")
              void setFolderDisplay(folder.id, { ...display, icon });
          }}
        >
          <DropdownMenuLabel>{UI_LANGUAGE.settings.icons}</DropdownMenuLabel>
          {(
            [
              [
                "original",
                siteIcons ? UI_LANGUAGE.settings.websiteIcon : UI_LANGUAGE.settings.firstLetter,
                siteIcons ? GlobeIcon : TextAaIcon,
              ],
              ["dot", UI_LANGUAGE.settings.dot, CircleIcon],
              ["dash", UI_LANGUAGE.settings.dash, MinusIcon],
              ["none", UI_LANGUAGE.settings.none, null],
            ] as const
          ).map(([value, label, Icon]) => (
            <MenuRadioItem key={value} value={value}>
              {Icon ? (
                <Icon
                  aria-hidden="true"
                  weight={value === "dot" ? "fill" : "regular"}
                  {...stylex.props(styles.menuPreview, value === "dot" && styles.dotPreview)}
                />
              ) : (
                <span aria-hidden="true" {...stylex.props(styles.menuPreview)} />
              )}
              {label}
            </MenuRadioItem>
          ))}
        </DropdownMenuRadioGroup>
        {view === "icons" ? (
          <>
            <DropdownMenuSeparator />
            <DropdownMenuGroup>
              <DropdownMenuLabel>{UI_LANGUAGE.settings.displayOptions}</DropdownMenuLabel>
              <MenuCheckboxItem
                checked={display.showTitle}
                onCheckedChange={(showTitle) => void setFolderDisplay(folder.id, { ...display, showTitle })}
              >
                {UI_LANGUAGE.settings.showTitle}
              </MenuCheckboxItem>
            </DropdownMenuGroup>
          </>
        ) : null}
        {view === "list" ? (
          <>
            <DropdownMenuSeparator />
            <DropdownMenuGroup>
              <DropdownMenuLabel>{UI_LANGUAGE.settings.displayOptions}</DropdownMenuLabel>
              <MenuCheckboxItem
                checked={display.showUrl ?? false}
                onCheckedChange={(showUrl) => void setFolderDisplay(folder.id, { ...display, showUrl })}
              >
                {UI_LANGUAGE.settings.showUrl}
              </MenuCheckboxItem>
            </DropdownMenuGroup>
          </>
        ) : null}
        {canModify ? (
          <>
            <DropdownMenuSeparator />
            <DropdownMenuItem onClick={deleteFolder}>
              <TrashSimpleIcon aria-hidden="true" />
              {UI_LANGUAGE.bookmark.removeFolder}
            </DropdownMenuItem>
          </>
        ) : null}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
