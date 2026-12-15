import { act, renderHook } from "@testing-library/react";
import type { KeyboardEvent, PointerEvent } from "react";
import { afterEach, expect, test, vi } from "vitest";

import { useFolderResize } from "./useFolderResize";

afterEach(() => {
  document.documentElement.style.fontSize = "";
});

test("a drag turns off the height transition until the new height is saved; a key step keeps it", async () => {
  document.documentElement.style.fontSize = "16px";
  const saving = Promise.withResolvers<void>();
  const saveHeight = vi.fn<(height: number | undefined) => Promise<void>>().mockReturnValueOnce(saving.promise);
  const { result } = renderHook(() => useFolderResize(saveHeight));
  const currentTarget = {
    previousElementSibling: { firstElementChild: { getBoundingClientRect: () => ({ height: 160 }) } },
    setPointerCapture: vi.fn<() => void>(),
    releasePointerCapture: vi.fn<() => void>(),
  };
  const pointer = (clientY: number) =>
    ({ clientY, pointerId: 1, currentTarget }) as unknown as PointerEvent<HTMLButtonElement>;

  act(() => result.current.handleStart(pointer(0)));
  act(() => result.current.handleMove(pointer(32)));
  expect(result.current.height).toBe(12);
  expect(result.current.isResizing).toBe(true);
  act(() => result.current.handleEnd(pointer(32)));
  expect(saveHeight).toHaveBeenCalledWith(12);
  expect(result.current.isResizing).toBe(true);
  await act(async () => saving.resolve());
  expect(result.current.isResizing).toBe(false);

  saveHeight.mockResolvedValue(undefined);
  act(() =>
    result.current.handleKeyDown({
      key: "ArrowDown",
      preventDefault: vi.fn<() => void>(),
      currentTarget,
    } as unknown as KeyboardEvent<HTMLButtonElement>),
  );
  expect(saveHeight).toHaveBeenLastCalledWith(11);
  expect(result.current.isResizing).toBe(false);
});
