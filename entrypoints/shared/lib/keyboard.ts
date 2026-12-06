/**
 * Whether a key pressed on `target` belongs to the control itself, so a page-wide shortcut should leave it alone.
 *
 * @param target The element the key event came from.
 * @param allowButtons Let shortcuts through on links and buttons, which do not use the key themselves.
 * @returns True for text fields, sliders, menus, dialogs, and the like, and for links and buttons unless allowed.
 * @example
 * if (isKeyboardShortcutTarget(event.target, true)) return;
 */
export function isKeyboardShortcutTarget(target: EventTarget | null, allowButtons = false): boolean {
  if (!(target instanceof HTMLElement)) {
    return false;
  }

  const protectedControl = target.closest(
    "input, textarea, select, [contenteditable]:not([contenteditable='false']), [data-bookmark-resize], [role='slider'], [role='separator'], [role='combobox'], [role='tablist'], [role='toolbar'], [role='dialog'], [role='listbox'], [role='menu'], [role='menubar'], [role='switch']",
  );
  return Boolean(protectedControl || (!allowButtons && target.closest("a, button, [role='button']")));
}
