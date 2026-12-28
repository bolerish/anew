import { spacingVars } from "@bolerish/tokens/semantic.stylex";
import {
  Combobox,
  ComboboxCollection,
  ComboboxEmpty,
  ComboboxInput,
  ComboboxItem,
  ComboboxList,
  ComboboxPopup,
} from "@bolerish/ui/combobox";
import { Kbd } from "@bolerish/ui/kbd";
import * as stylex from "@stylexjs/stylex";
import { useEffect, useRef, useState, type ComponentProps, type ReactNode } from "react";
import { flushSync } from "react-dom";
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

/** Results mounted at first, and added each time the reader gets near the end of the mounted ones. */
const RESULTS_STEP = 50;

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
  const [mountedCount, setMountedCount] = useState(RESULTS_STEP);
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

  const changeValue = (next: string) => {
    onValueChange(next);
    setMountedCount(RESULTS_STEP);
    highlighted.current = undefined;
  };

  const handleKeyDown: NonNullable<ComponentProps<typeof ComboboxInput>["onKeyDown"]> = (e) => {
    if (e.nativeEvent.isComposing) return;
    if (e.key === "Enter" && !highlighted.current) {
      e.preventDefault();
      e.preventBaseUIHandler();
      onSubmit?.();
      return;
    }
    if (e.key === "ArrowUp" && !highlighted.current && mountedCount < items.length) {
      // Up from the field goes to the last result, so that one must be in the list before the combobox moves.
      flushSync(() => setMountedCount(items.length));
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
    changeValue("");
  };

  return (
    <Combobox<T>
      items={items}
      limit={mountedCount}
      filter={null}
      autoHighlight={false}
      highlightItemOnHover={false}
      value={null}
      inputValue={value}
      onInputValueChange={changeValue}
      open={open && Boolean(value.trim())}
      onOpenChange={setOpen}
      itemToStringLabel={itemLabel}
      onItemHighlighted={(item, { index }) => {
        highlighted.current = item;
        // Stay ahead of a held arrow key, which can outrun the scroll observer.
        if (index >= mountedCount - RESULTS_STEP / 2) setMountedCount(mountedCount + RESULTS_STEP);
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
          <ComboboxCollection>
            {(item: T, index: number) => (
              <Result
                key={itemKey(item)}
                item={item}
                position={index + 1}
                total={items.length}
                renderItem={renderItem}
              />
            )}
          </ComboboxCollection>
          {mountedCount < items.length ? (
            // A new key observes again, so results keep coming while the end is still in view.
            <ResultsEnd key={mountedCount} onNear={() => setMountedCount(mountedCount + RESULTS_STEP)} />
          ) : null}
        </ComboboxList>
      </ComboboxPopup>
    </Combobox>
  );
}

/** Its own component, so that mounting more results does not render the mounted ones again. */
function Result<T>({
  item,
  position,
  total,
  renderItem,
}: {
  item: T;
  position: number;
  total: number;
  renderItem: (item: T) => ReactNode;
}) {
  // Only some results are mounted, so each one states its place among all of them.
  return (
    <ComboboxItem value={item} aria-posinset={position} aria-setsize={total}>
      {renderItem(item)}
    </ComboboxItem>
  );
}

/** Marks the end of the mounted results and reports when it is within one list height of the visible part. */
function ResultsEnd({ onNear }: { onNear: () => void }) {
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const end = ref.current;
    if (!end) return;
    const observer = new IntersectionObserver(
      ([entry]) => {
        if (entry?.isIntersecting) onNear();
      },
      { root: end.parentElement, rootMargin: "0px 0px 100% 0px" },
    );
    observer.observe(end);
    return () => observer.disconnect();
  }, [onNear]);

  return <div ref={ref} aria-hidden="true" />;
}
