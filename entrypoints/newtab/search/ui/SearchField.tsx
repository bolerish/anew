import { spacingVars } from "@bolerish/tokens/semantic.stylex";
import {
  Combobox,
  ComboboxEmpty,
  ComboboxInput,
  ComboboxItem,
  ComboboxList,
  ComboboxPopup,
} from "@bolerish/ui/combobox";
import { Kbd } from "@bolerish/ui/kbd";
import * as stylex from "@stylexjs/stylex";
import { useEffect, useRef, useState, type ComponentProps, type ReactNode } from "react";
import { isKeyboardShortcutTarget } from "~shared/lib/keyboard";
import { inputFocusStyles } from "~shared/styles/input-focus";

const styles = stylex.create({
  popup: {
    width: "var(--anchor-width)",
    minWidth: 0,
    maxWidth: "var(--available-width)",
    boxSizing: "border-box",
  },
  form: { marginInline: spacingVars.space4, flexShrink: 0 },
  formFlushEnd: { marginInlineEnd: 0 },
});

type SearchFieldProps<T> = {
  ariaLabel: string;
  emptyLabel: string;
  items: readonly T[];
  placeholder: string;
  value: string;
  itemKey: (item: T) => string;
  itemLabel: (item: T) => string;
  onSelect: (item: T) => void;
  /** Enter with no result highlighted, or the form submitted. */
  onSubmit?: () => void;
  onValueChange: (value: string) => void;
  renderItem: (item: T) => ReactNode;
  startAddon?: ReactNode;
  /** Run the underline to the right edge of its row instead of stopping a little short. */
  flushEnd?: boolean;
};

/**
 * The page's search field: an underlined input with a result list. The bookmark page and the RSS page both use it;
 * they differ in what the results are and what choosing one does.
 */
export function SearchField<T>({
  ariaLabel,
  emptyLabel,
  items,
  placeholder,
  value,
  itemKey,
  itemLabel,
  onSelect,
  onSubmit,
  onValueChange,
  renderItem,
  startAddon,
  flushEnd = false,
}: SearchFieldProps<T>) {
  const [open, setOpen] = useState(false);
  const highlighted = useRef<T | undefined>(undefined);
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    window.addEventListener("keydown", handleSearchFocusShortcut);

    return () => {
      window.removeEventListener("keydown", handleSearchFocusShortcut);
    };

    function handleSearchFocusShortcut(e: KeyboardEvent) {
      const hasModifier = e.metaKey || e.ctrlKey || e.altKey;
      if (e.isComposing || e.key !== "/" || hasModifier) {
        return;
      }

      if (isKeyboardShortcutTarget(e.target, true)) {
        return;
      }

      e.preventDefault();
      inputRef.current?.focus();
    }
  }, []);

  const handleKeyDown: NonNullable<ComponentProps<typeof ComboboxInput>["onKeyDown"]> = (e) => {
    if (e.nativeEvent.isComposing) return;
    if (e.key === "Enter" && !highlighted.current) {
      e.preventDefault();
      e.preventBaseUIHandler();
      onSubmit?.();
      return;
    }
    if (e.key !== "Escape") {
      return;
    }
    e.preventDefault();
    e.preventBaseUIHandler();
    e.stopPropagation();
    inputRef.current?.blur();
    setOpen(false);
    highlighted.current = undefined;
    onValueChange("");
  };

  return (
    <Combobox<T>
      items={items}
      filter={null}
      autoHighlight={false}
      highlightItemOnHover={false}
      value={null}
      inputValue={value}
      onInputValueChange={(next) => {
        onValueChange(next);
        highlighted.current = undefined;
      }}
      open={open && Boolean(value.trim())}
      onOpenChange={setOpen}
      itemToStringLabel={itemLabel}
      onItemHighlighted={(item) => {
        highlighted.current = item;
      }}
      onValueChange={(item) => {
        if (item) onSelect(item);
      }}
    >
      <form
        data-field="underline"
        {...stylex.props(styles.form, flushEnd && styles.formFlushEnd)}
        onSubmit={(e) => {
          e.preventDefault();
          onSubmit?.();
        }}
      >
        <ComboboxInput
          variant="inline"
          className={stylex.props(inputFocusStyles.underline).className}
          startAddon={startAddon}
          endAddon={<Kbd>/</Kbd>}
          aria-label={ariaLabel}
          ref={inputRef}
          onKeyDown={handleKeyDown}
          placeholder={placeholder}
        />
      </form>
      <ComboboxPopup xstyle={styles.popup}>
        <ComboboxEmpty>{emptyLabel}</ComboboxEmpty>
        <ComboboxList>
          {(item: T) => (
            <ComboboxItem key={itemKey(item)} value={item}>
              {renderItem(item)}
            </ComboboxItem>
          )}
        </ComboboxList>
      </ComboboxPopup>
    </Combobox>
  );
}
